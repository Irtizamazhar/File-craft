#!/usr/bin/env node
// Prepares every extension for release (development only). Safe to run again: each step changes a file only once.
//   node scripts/release.mjs <website folder>
// - copies _shared/ui/account.js into each extension and loads it first in its service worker and pages
// - adds the permissions of the account check to the manifest, and describes them in the README
// - writes RELEASE.md (permissions, privacy answers and package list) and <website folder>/lib/extension-catalog.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = '1.1.0';
const SITE = 'https://www.editgoo.com/*';
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, '_shared', 'catalog.json'), 'utf8')).extensions;
const account = fs.readFileSync(path.join(ROOT, '_shared', 'ui', 'account.js'), 'utf8').replaceAll('\r\n', '\n');
const GROUPS = { A: 'Quick tools', B: 'Documents & media', C: 'Privacy & control', D: 'Tabs & browser', E: 'Browsing & accessibility', F: 'Productivity', G: 'Research & monitoring' };
// These keep working on pages or network requests while nobody opens them, so sign-out is also checked by a timer.
const ALWAYS_ON = new Set([2, 3, 9, 13, 15, 16, 19, 22, 26, 27, 30, 31, 34, 35, 36, 37, 38, 39, 43, 44, 45, 46, 47, 48, 50]);
// Not usable on their own: an audio/parser document nobody sees, and the pages shown instead of a blocked site.
const UNGATED = new Set(['offscreen.html', 'pages/blocked.html', 'pages/limit.html']);

const read = (file) => fs.readFileSync(file, 'utf8');
const save = (file, text) => { if (!fs.existsSync(file) || read(file) !== text) fs.writeFileSync(file, text); };
const pagesOf = (dir, base = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  if (entry.isDirectory()) return entry.name === 'lib' || entry.name === '_metadata' ? [] : pagesOf(full, base);
  return entry.name.endsWith('.html') ? [path.relative(base, full).replaceAll('\\', '/')] : [];
});

/** One line per permission list, as in the other manifests. */
const stringify = (manifest) => JSON.stringify(manifest, null, 2).replace(/\[\s+((?:"[^"]*",?\s*)+)\]/g, (_, items) => `[${items.trim().replace(/\s*\n\s*/g, ' ')}]`)
  .replace(/\{\s+((?:"\d+": "[^"]*",?\s*)+)\}/g, (_, items) => `{ ${items.trim().replace(/\s*\n\s*/g, ' ')} }`) + '\n';

function patchReadme(text, { always, added }) {
  if (text.includes('**Editgoo account check.**')) return text;
  const start = text.search(/^## Privacy/m);
  const end = start + 3 + text.slice(start + 3).search(/^## /m);
  const privacy = text.slice(start, end).trimEnd()
    .replace(/does not collect, send or sell any data/g, 'does not sell data and sends nothing except the account check below')
    .replace(/makes no network requests( of its own)?/g, 'makes no network requests except the account check below')
    .replace(/No network requests/g, 'No network requests except the account check below')
    .replace(/no network request other than/g, 'no network request other than the account check below and')
    .replace(/no analytics and no network access/g, 'no analytics and no network access except the account check below')
    .replace(/No data is collected or transmitted, there are no analytics or tracking, and there is no server\./g, 'There are no analytics or tracking, and nothing is sent except the account check below.')
    .replace(/No server, no account, no analytics\./g, 'No analytics.')
    .replace(/there is no account, no analytics/g, 'there are no analytics').replace(/no upload, no account, no/g, 'no upload, no')
    .replace(/there is no server, no analytics and no tracking/g, 'there are no analytics and no tracking')
    .replace(/Nothing is sent anywhere: no server, no analytics, no tracking\./g, 'None of it is sent anywhere: no analytics, no tracking.')
    .replace(/No data is sent to Editgoo or anyone else\./g, 'The links you preview are not sent to Editgoo or anyone else.')
    .replace(/nothing is stored or uploaded/g, 'nothing from the page is stored or uploaded');
  const check = `\n\n**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks \`https://www.editgoo.com/api/extensions/status\` when you open or use it${always ? ' and about every 30 minutes while Chrome is running' : ''}. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out${always ? ', the extension stops; pages that were already open may keep their changes until you reload them' : ', the extension asks you to sign in again'}. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).\n\n`;
  let body = text.slice(0, start);
  const tail = text.slice(end);
  const rows = [['Host access to `https://www.editgoo.com/*`', 'Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website.']];
  if (added.includes('storage')) rows.push(['`storage`', 'Remembers the result of the account check on this device.']);
  if (added.includes('alarms')) rows.push(['`alarms`', 'Repeats the account check about every 30 minutes, so the extension stops after you sign out.']);
  const at = body.search(/^## Permissions/m);
  let section = body.slice(at);
  body = body.slice(0, at);
  section = section.replace('The extension has no host permissions:', 'The extension has no access to other sites:').replace('The extension has no host permissions and', 'The extension has no access to other sites and')
    .replace('Not accessed: the content of web pages (no content scripts, no site access), your microphone, camera or screen, your browsing history, and the network.', 'Not accessed: the content of web pages (no content scripts), your microphone, camera or screen, and your browsing history.')
    .replace(' only | Adds the blur styles to WhatsApp Web. The extension does not run on any other website.', ' | Adds the blur styles to WhatsApp Web. The extension does not change any other website.')
    .replace(/^None\. The extension only opens its own page/m, 'The extension only opens its own page');
  const tableEnd = [...section.matchAll(/^\|.*\|[ \t]*$/gm)].at(-1);
  if (tableEnd) {
    const i = tableEnd.index + tableEnd[0].length;
    section = section.slice(0, i) + rows.map(([a, b]) => `\n| ${a} | ${b} |`).join('') + section.slice(i);
  } else {
    section = section.trimEnd() + `\n${/^- /m.test(section) ? '' : '\n'}` + rows.map(([a, b]) => `- ${a}: ${b[0].toLowerCase()}${b.slice(1)}\n`).join('') + '\n';
  }
  return body + section + privacy + check + tail;
}

const entries = [];
for (const item of catalog) {
  const dir = path.join(ROOT, item.folder);
  const manifestFile = path.join(dir, 'manifest.json');
  const manifest = JSON.parse(read(manifestFile));
  const always = ALWAYS_ON.has(item.n);
  const needed = always ? ['storage', 'alarms'] : ['storage'];
  const before = manifest.permissions || [];
  const added = needed.filter((name) => !before.includes(name));
  if (!(manifest.host_permissions || []).includes(SITE)) {
    manifest.permissions = [...before, ...added];
    manifest.host_permissions = [...(manifest.host_permissions || []), SITE];
    manifest.version = VERSION;
    manifest.background ??= always ? { service_worker: 'background.js' } : undefined;
    save(manifestFile, stringify(manifest));
    const readme = path.join(dir, 'README.md');
    save(readme, patchReadme(read(readme).replaceAll('\r\n', '\n'), { always, added }));
  }
  save(path.join(dir, 'ui', 'account.js'), account.replace('__SLUG__', item.folder).replace('__NAME__', item.short));

  if (manifest.background) {
    const file = path.join(dir, manifest.background.service_worker);
    let code = fs.existsSync(file) ? read(file) : `/* ${item.short} – service worker: only the Editgoo account check (ui/account.js). */\n'use strict';\n`;
    if (!code.includes("importScripts('ui/account.js')")) {
      const line = "importScripts('ui/account.js'); // first: it guards the listeners added below\n";
      const strict = code.match(/^'use strict';[^\n]*\n/m);
      const comment = code.match(/^\/\*[\s\S]*?\*\/[ \t]*\r?\n/);
      const at = strict ? strict.index + strict[0].length : comment ? comment[0].length : 0;
      code = code.slice(0, at) + line + code.slice(at);
    }
    save(file, code);
  }
  for (const page of pagesOf(dir)) {
    if (UNGATED.has(page)) continue;
    const file = path.join(dir, page);
    const html = read(file);
    const src = `${'../'.repeat(page.split('/').length - 1)}ui/account.js`;
    if (html.includes(`src="${src}"`)) continue;
    if (!/<script\b/.test(html)) throw new Error(`${item.folder}/${page} has no script to place the account check before`);
    save(file, html.replace(/([ \t]*)<script\b/, (tag, indent) => `${indent}<script src="${src}"></script>\n${tag}`));
  }

  const readme = read(path.join(dir, 'README.md'));
  entries.push({ item, manifest, readme, always });
}

const section = (text, name) => text.split(new RegExp(`^## ${name}.*$`, 'm'))[1].split(/^## /m)[0].trim();
const all = (m) => [...(m.permissions || []), ...(m.host_permissions || [])];
const optional = (m) => [...(m.optional_permissions || []), ...(m.optional_host_permissions || [])];
save(path.join(ROOT, 'RELEASE.md'), `# Release review: 50 extensions and All-in-One

Generated by \`node scripts/release.mjs\`. Nothing here is published: Chrome Web Store publication needs the owner's developer account.

## Answers for every Chrome Web Store "Privacy practices" form
- **Account:** the extension is free and needs a free Editgoo account. Say this in the listing, and give reviewers a test account in "Test instructions".
- **Host access to www.editgoo.com:** "Checks whether the user is signed in to Editgoo and has activated this extension."
- **Data collected:** tick "Authentication information" (the Editgoo sign-in cookie is sent to Editgoo only) and "User activity" (the days on which an extension was used are stored with the account). Nothing is sold, used for other purposes or used for creditworthiness.
- **Remote code:** no.
- **Privacy policy:** https://www.editgoo.com/privacy
- **Single purpose:** the first line under the extension's name below.

## Packages
| Extension | Package | Permissions | Asked for only when a feature is turned on |
|---|---|---|---|
${entries.map(({ item, manifest }) => `| ${item.store.replaceAll('|', '/')} | \`${item.folder}-v${manifest.version}.zip\` | ${all(manifest).join(', ')} | ${optional(manifest).join(', ') || 'none'} |`).join('\n')}

${entries.map(({ item, manifest, readme }) => `## ${item.store}\n${manifest.description}\n\n${section(readme, 'Permissions')}`).join('\n\n')}
`);

const website = process.argv[2];
if (website) save(path.join(path.resolve(website), 'lib', 'extension-catalog.json'), JSON.stringify(entries.map(({ item, manifest }) => ({
  slug: item.folder, name: item.store, short: item.short, description: manifest.description, category: GROUPS[item.group], version: manifest.version,
  permissions: [...all(manifest), ...optional(manifest).map((name) => `${name} (optional)`)],
})), null, 2) + '\n');
console.log(`${entries.length} extensions ready.`);
