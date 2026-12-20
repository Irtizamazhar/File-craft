#!/usr/bin/env node
// Validates Editgoo extensions (development only).
//   node scripts/validate.mjs                 all folders from _shared/catalog.json (missing folders are reported)
//   node scripts/validate.mjs 07 12-qr-code-generator   only these (number or folder name)
//   node scripts/validate.mjs --json          machine-readable result on stdout
// Exit code 1 when any ERROR is found. WARN lines do not fail the run but should be read.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, '_shared', 'catalog.json'), 'utf8')).extensions;
const sharedBrandCss = fs.readFileSync(path.join(ROOT, '_shared', 'ui', 'brand.css'), 'utf8');
const sharedUiJs = fs.readFileSync(path.join(ROOT, '_shared', 'ui', 'ui.js'), 'utf8');
const sharedAccountJs = fs.readFileSync(path.join(ROOT, '_shared', 'ui', 'account.js'), 'utf8').replaceAll('\r\n', '\n');

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const wanted = args.filter((a) => !a.startsWith('--'));
const entries = wanted.length
  ? catalog.filter((e) => wanted.some((w) => e.folder === w || e.folder.startsWith(`${w.padStart(2, '0')}-`) || String(e.n) === w))
  : catalog;

const KNOWN_PERMISSIONS = new Set(['activeTab', 'alarms', 'background', 'bookmarks', 'browsingData', 'clipboardRead', 'clipboardWrite', 'contentSettings', 'contextMenus', 'cookies', 'declarativeContent', 'declarativeNetRequest', 'declarativeNetRequestWithHostAccess', 'declarativeNetRequestFeedback', 'downloads', 'downloads.open', 'downloads.ui', 'favicon', 'fontSettings', 'history', 'idle', 'notifications', 'offscreen', 'power', 'readingList', 'scripting', 'search', 'sessions', 'sidePanel', 'storage', 'system.cpu', 'system.display', 'system.memory', 'system.storage', 'tabCapture', 'tabGroups', 'tabs', 'topSites', 'tts', 'ttsEngine', 'unlimitedStorage', 'webNavigation', 'webRequest', 'contextMenus', 'userScripts', 'identity', 'geolocation', 'pageCapture', 'printing', 'desktopCapture']);
const FORBIDDEN_PERMISSIONS = new Set(['debugger', 'nativeMessaging', 'proxy', 'management', 'webRequestBlocking', 'privacy', 'enterprise.deviceAttributes', 'enterprise.platformKeys', 'certificateProvider', 'vpnProvider']);
const NOTABLE_PERMISSIONS = { history: 'reads browsing history', cookies: 'reads cookies', tabs: 'reads tab URLs and titles', webNavigation: 'reads browsing history', clipboardRead: 'reads the clipboard', downloads: 'manages downloads', browsingData: 'deletes browsing data', webRequest: 'observes network requests', userScripts: 'runs user scripts' };

function pngSize(file) {
  const buf = fs.readFileSync(file);
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

function walk(dir, base = dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = path.relative(base, full).replace(/\\/g, '/');
    const stat = fs.statSync(full);
    out.push({ full, rel, name, dir: stat.isDirectory(), size: stat.size });
    if (stat.isDirectory() && name !== 'node_modules' && name !== '.git' && name !== '_metadata') walk(full, base, out);
  }
  return out;
}

function checkSyntax(file) {
  const code = fs.readFileSync(file, 'utf8');
  try {
    new vm.Script(code, { filename: file });
    return null;
  } catch (err) {
    if (!(err instanceof SyntaxError)) return null;
    // Maybe an ES module: let node decide (it detects module syntax).
    const res = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (res.status === 0) return null;
    return (res.stderr || err.message).split('\n').filter((l) => l.trim()).slice(0, 4).join(' | ');
  }
}

function validate(entry) {
  const errors = [];
  const warns = [];
  const infos = [];
  const dir = path.join(ROOT, entry.folder);
  const E = (m) => errors.push(m);
  const W = (m) => warns.push(m);
  if (!fs.existsSync(dir)) return { entry, missing: true, errors: ['folder does not exist'], warns, infos };
  const manifestFile = path.join(dir, 'manifest.json');
  if (!fs.existsSync(manifestFile)) return { entry, errors: ['manifest.json missing'], warns, infos };
  let m;
  try { m = JSON.parse(fs.readFileSync(manifestFile, 'utf8')); } catch (err) { return { entry, errors: [`manifest.json is not valid JSON: ${err.message}`], warns, infos }; }

  const exists = (rel) => rel && fs.existsSync(path.join(dir, rel.replace(/^\//, '').split(/[?#]/)[0]));
  const needFile = (rel, what) => { if (!rel) return; if (!exists(rel)) E(`${what} file missing: ${rel}`); };

  // ---- manifest basics
  if (m.manifest_version !== 3) E('manifest_version must be 3');
  if (m.name !== entry.store) E(`name must be exactly "${entry.store}" (is "${m.name}")`);
  if ((m.name || '').length > 75) E('name longer than 75 characters');
  if (!String(m.short_name || '').startsWith('Editgoo ')) E('short_name must start with "Editgoo "');
  if (m.short_name && m.short_name !== entry.short) W(`short_name is "${m.short_name}", catalog says "${entry.short}"`);
  if (!m.description) E('description missing');
  else if (m.description.length > 132) E(`description is ${m.description.length} characters (max 132)`);
  if (!/^\d+(\.\d+){0,3}$/.test(m.version || '')) E('version must look like 1.0.0');
  if (m.key) W('manifest has "key"; remove it before uploading to the Chrome Web Store');
  if (m.update_url) E('update_url must not be set for Chrome Web Store items');

  // ---- icons
  for (const size of ['16', '32', '48', '128']) {
    const rel = m.icons?.[size];
    if (!rel) { E(`icons.${size} missing`); continue; }
    if (!exists(rel)) { E(`icon file missing: ${rel}`); continue; }
    const dim = pngSize(path.join(dir, rel));
    if (!dim) E(`${rel} is not a PNG`);
    else if (dim.w !== +size || dim.h !== +size) E(`${rel} is ${dim.w}x${dim.h}, expected ${size}x${size}`);
  }
  if (!m.action) W('no "action" (toolbar button)');
  else {
    if (m.action.default_popup) needFile(m.action.default_popup, 'action.default_popup');
    if (!m.action.default_icon) W('action.default_icon not set (Chrome falls back to icons)');
    else if (typeof m.action.default_icon === 'object') for (const rel of Object.values(m.action.default_icon)) needFile(rel, 'action.default_icon');
  }

  // ---- referenced files
  if (m.background) {
    if (m.background.scripts || m.background.page) E('MV3 needs background.service_worker (not scripts/page)');
    needFile(m.background.service_worker, 'background.service_worker');
  }
  for (const cs of m.content_scripts || []) {
    if (!cs.matches?.length) E('content_scripts entry without matches');
    for (const rel of [...(cs.js || []), ...(cs.css || [])]) needFile(rel, 'content_scripts');
    if ((cs.matches || []).some((x) => x === '<all_urls>' || x.startsWith('*://*/') || x === 'http://*/*' || x === 'https://*/*')) W('content_scripts run on all sites at install time; prefer activeTab or optional host permissions');
  }
  needFile(m.options_page, 'options_page');
  needFile(m.options_ui?.page, 'options_ui.page');
  needFile(m.side_panel?.default_path, 'side_panel.default_path');
  needFile(m.devtools_page, 'devtools_page');
  for (const war of m.web_accessible_resources || []) {
    for (const rel of war.resources || []) if (!/[*]/.test(rel)) needFile(rel, 'web_accessible_resources');
    if (!war.matches && !war.extension_ids) E('web_accessible_resources entry needs matches');
  }
  for (const rr of m.declarative_net_request?.rule_resources || []) {
    if (!exists(rr.path)) { E(`DNR ruleset missing: ${rr.path}`); continue; }
    try {
      const rules = JSON.parse(fs.readFileSync(path.join(dir, rr.path), 'utf8'));
      if (!Array.isArray(rules)) E(`${rr.path} must be a JSON array`);
      else {
        const ids = new Set();
        for (const r of rules) {
          if (!Number.isInteger(r.id) || r.id < 1) { E(`${rr.path}: rule with invalid id ${r.id}`); break; }
          if (ids.has(r.id)) { E(`${rr.path}: duplicate rule id ${r.id}`); break; }
          ids.add(r.id);
          if (!r.action?.type || !r.condition) { E(`${rr.path}: rule ${r.id} needs action.type and condition`); break; }
        }
        if (rules.length > 30000) E(`${rr.path}: ${rules.length} rules (static limit 30000)`);
        infos.push(`${rr.path}: ${rules.length} rules`);
      }
    } catch (err) { E(`${rr.path} is not valid JSON: ${err.message}`); }
  }
  const suggested = Object.values(m.commands || {}).filter((c) => c.suggested_key).length;
  if (suggested > 4) E(`${suggested} commands with suggested_key (Chrome allows 4)`);

  // ---- permissions
  const perms = [...(m.permissions || []), ...(m.optional_permissions || [])];
  for (const p of perms) {
    if (FORBIDDEN_PERMISSIONS.has(p)) E(`permission "${p}" is not allowed in these extensions`);
    else if (!KNOWN_PERMISSIONS.has(p)) W(`unknown permission "${p}"`);
    if (NOTABLE_PERMISSIONS[p] && (m.permissions || []).includes(p)) infos.push(`required permission "${p}" (${NOTABLE_PERMISSIONS[p]}): explain it in README`);
  }
  const hosts = m.host_permissions || [];
  if (hosts.some((h) => h === '<all_urls>' || /^(\*|https?):\/\/\*\//.test(h))) W('host_permissions include all sites at install time: must be genuinely required and explained in README');
  if ((m.permissions || []).some((p) => p.includes('://') || p === '<all_urls>')) E('host patterns belong in host_permissions, not permissions');
  const csp = m.content_security_policy?.extension_pages || '';
  if (/unsafe-eval|unsafe-inline|https?:|\bdata:/.test(csp.replace(/'wasm-unsafe-eval'/g, ''))) E(`content_security_policy.extension_pages is too loose: ${csp}`);

  // ---- files
  const files = walk(dir);
  let total = 0;
  for (const f of files) {
    if (!f.dir) total += f.size;
    const parts = f.rel.split('/');
    if (parts.some((p) => p === '_metadata')) { if (f.name === '_metadata') W('_metadata/ was created by Chrome when loading unpacked; zip-all skips it'); continue; }
    if (parts.some((p) => p.startsWith('_') && p !== '_locales')) E(`"${f.rel}": names starting with "_" are reserved by Chrome`);
    if (/\.(ts|tsx|mts|cts)$/i.test(f.name)) E(`"${f.rel}": TypeScript files are not allowed (the website's tsconfig would type-check them)`);
    if (f.dir && (f.name === 'node_modules' || f.name === '.git')) E(`"${f.rel}" must not be inside an extension`);
    if (!f.dir && f.size > 40 * 1024 * 1024) W(`"${f.rel}" is ${(f.size / 1048576).toFixed(1)} MB`);
    if (!f.dir && /\.(map)$/i.test(f.name)) W(`"${f.rel}": source maps are not needed`);
  }
  infos.push(`size ${(total / 1048576).toFixed(2)} MB in ${files.filter((f) => !f.dir).length} files`);

  // ---- HTML
  const htmlFiles = files.filter((f) => !f.dir && /\.html?$/i.test(f.name) && !f.rel.startsWith('lib/'));
  const moduleScripts = new Set();
  if (m.background?.type === 'module' && m.background.service_worker) moduleScripts.add(m.background.service_worker.replace(/^\//, ''));
  for (const f of htmlFiles) {
    const html = fs.readFileSync(f.full, 'utf8');
    const base = path.posix.dirname(f.rel);
    const resolveRel = (src) => (src.startsWith('/') ? src.slice(1) : path.posix.normalize(path.posix.join(base, src)));
    for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      const attrs = match[1];
      const src = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
      const type = attrs.match(/\btype\s*=\s*["']([^"']+)["']/i)?.[1] || '';
      if (!src) {
        if (match[2].trim() && !/json|template/i.test(type)) E(`${f.rel}: inline <script> (blocked by the MV3 content security policy)`);
        continue;
      }
      if (/^(https?:)?\/\//i.test(src)) { E(`${f.rel}: remote script ${src}`); continue; }
      if (!exists(resolveRel(src))) E(`${f.rel}: script not found: ${src}`);
      if (/module/i.test(type)) moduleScripts.add(resolveRel(src));
    }
    for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
      const tag = match[0];
      const href = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
      if (!href || !/stylesheet|icon|preload|modulepreload/i.test(tag)) continue;
      if (/^(https?:)?\/\//i.test(href)) E(`${f.rel}: remote resource ${href}`);
      else if (!exists(resolveRel(href))) E(`${f.rel}: file not found: ${href}`);
    }
    for (const match of html.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) {
      const src = match[1];
      if (/^(https?:)?\/\//i.test(src)) W(`${f.rel}: remote image ${src}`);
      else if (!/^data:|^blob:/i.test(src) && !exists(resolveRel(src))) E(`${f.rel}: image not found: ${src}`);
    }
    const tagsOnly = html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<style\b[\s\S]*?<\/style>/gi, '');
    const handler = tagsOnly.match(/<[a-z][^>]*\son[a-z]+\s*=\s*["'][^"']*["'][^>]*>/i);
    if (handler) E(`${f.rel}: inline event handler (blocked by CSP): ${handler[0].slice(0, 80)}`);
    if (/href\s*=\s*["']javascript:/i.test(tagsOnly)) E(`${f.rel}: javascript: link (blocked by CSP)`);
  }
  // branding
  const popupHtml = m.action?.default_popup && exists(m.action.default_popup) ? fs.readFileSync(path.join(dir, m.action.default_popup.replace(/^\//, '')), 'utf8') : '';
  if (m.action?.default_popup) {
    if (!/editgoo-logo\.png/.test(popupHtml)) W('popup does not show the Editgoo logo (ui/editgoo-logo.png)');
    if (!/brand\.css/.test(popupHtml)) W('popup does not use ui/brand.css');
  }
  if (exists('ui/brand.css') && fs.readFileSync(path.join(dir, 'ui/brand.css'), 'utf8') !== sharedBrandCss) W('ui/brand.css differs from _shared/ui/brand.css (put extension styles in your own CSS file)');
  if (exists('ui/ui.js') && fs.readFileSync(path.join(dir, 'ui/ui.js'), 'utf8') !== sharedUiJs) W('ui/ui.js differs from _shared/ui/ui.js');

  // ---- account check (scripts/release.mjs)
  const accountJs = sharedAccountJs.replace('__SLUG__', entry.folder).replace('__NAME__', entry.short);
  if (!exists('ui/account.js') || fs.readFileSync(path.join(dir, 'ui/account.js'), 'utf8').replaceAll('\r\n', '\n') !== accountJs) E('ui/account.js is missing or out of date: run scripts/release.mjs');
  if (!(m.host_permissions || []).includes('https://www.editgoo.com/*') || !(m.permissions || []).includes('storage')) E('the account check needs host access to https://www.editgoo.com/* and "storage"');
  if (m.background && !/^(?:\s|\/\*[\s\S]*?\*\/|\/\/.*|'use strict';)*importScripts\('ui\/account\.js'\)/.test(fs.readFileSync(path.join(dir, m.background.service_worker), 'utf8'))) E('the service worker must load ui/account.js first');
  for (const f of htmlFiles) {
    if (['offscreen.html', 'pages/blocked.html', 'pages/limit.html'].includes(f.rel)) continue;
    if (!/^(?:\.\.\/)*ui\/account\.js$/.test(fs.readFileSync(f.full, 'utf8').match(/<script\b[^>]*\bsrc="([^"]+)"/)?.[1] || '')) E(`${f.rel} must load ui/account.js first`);
  }

  // ---- JavaScript
  const jsFiles = files.filter((f) => !f.dir && /\.(m?js)$/i.test(f.name));
  for (const f of jsFiles) {
    const own = !f.rel.startsWith('lib/');
    if (f.size <= 3 * 1024 * 1024) {
      const problem = checkSyntax(f.full);
      if (problem) E(`${f.rel}: syntax error: ${problem}`);
    }
    if (!own) continue;
    const code = fs.readFileSync(f.full, 'utf8');
    const stripped = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
    if (/\beval\s*\(/.test(stripped)) E(`${f.rel}: eval() is not allowed`);
    if (/\bnew\s+Function\s*\(/.test(stripped)) E(`${f.rel}: new Function() is not allowed`);
    if (/\bset(Timeout|Interval)\s*\(\s*['"`]/.test(stripped)) E(`${f.rel}: string passed to setTimeout/setInterval`);
    if (/(importScripts|import)\s*\(\s*['"`](https?:)?\/\//.test(stripped) || /\bfrom\s+['"`](https?:)?\/\//.test(stripped)) E(`${f.rel}: loads remote code`);
    if (/googletagmanager|google-analytics\.com|gtag\(|mixpanel|segment\.(io|com)|hotjar|amplitude\.com|posthog|sentry\.io|clarity\.ms|doubleclick\.net\/(?!.*block)/i.test(stripped) && !/rules|filters|blocklist|trackers/i.test(f.rel)) W(`${f.rel}: mentions an analytics/ads service (must not be used for tracking)`);
    for (const url of stripped.matchAll(/fetch\s*\(\s*['"`](https?:\/\/[^'"`]+)/g)) W(`${f.rel}: fetches a fixed remote URL ${url[1]}`);
  }

  // ---- README
  const readmeFile = path.join(dir, 'README.md');
  if (!fs.existsSync(readmeFile)) E('README.md missing');
  else {
    const md = fs.readFileSync(readmeFile, 'utf8');
    const lines = md.split(/\r?\n/);
    if (!lines[0].startsWith('# ')) E('README.md must start with "# <store name>"');
    else if (lines[0].slice(2).trim() !== entry.store) W(`README title should be the store name "${entry.store}"`);
    const firstText = lines.slice(1).find((l) => l.trim());
    if (!firstText || firstText.startsWith('#') || !/[.!]$/.test(firstText.trim())) E('README.md: the first line after the title must be one sentence describing the extension');
    for (const section of ['Main features', 'How to use', 'Permissions', 'Privacy', 'Known limitations']) {
      if (!new RegExp(`^##\\s+${section}`, 'mi').test(md)) E(`README.md: missing "## ${section}" section`);
    }
  }

  // ---- third-party licences
  if (fs.existsSync(path.join(dir, 'lib'))) {
    const libFiles = files.filter((f) => f.rel.startsWith('lib/') && !f.dir);
    if (libFiles.length && !libFiles.some((f) => /licen[cs]e|notice|third.?party/i.test(f.name))) E('lib/ has third-party files but no LICENSE/NOTICE file');
  }
  return { entry, errors, warns, infos };
}

const results = entries.map(validate);
if (asJson) {
  process.stdout.write(JSON.stringify(results.map((r) => ({ n: r.entry.n, folder: r.entry.folder, missing: !!r.missing, errors: r.errors, warnings: r.warns, info: r.infos })), null, 2));
} else {
  let failed = 0;
  for (const r of results) {
    const status = r.missing ? 'MISSING' : r.errors.length ? 'FAIL' : 'OK';
    if (status !== 'OK') failed++;
    console.log(`${status.padEnd(7)} ${r.entry.folder}${r.warns.length ? `  (${r.warns.length} warning${r.warns.length > 1 ? 's' : ''})` : ''}`);
    if (r.missing) continue;
    for (const e of r.errors) console.log(`   ERROR ${e}`);
    for (const w of r.warns) console.log(`   WARN  ${w}`);
    if (process.env.EG_VERBOSE) for (const i of r.infos) console.log(`   info  ${i}`);
  }
  console.log(`\n${results.length - failed}/${results.length} passed.`);
}
process.exitCode = results.some((r) => r.errors.length) ? 1 : 0;
