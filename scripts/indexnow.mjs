import { mkdir, readFile, rename, rmdir, writeFile } from 'node:fs/promises';
import { isAbsolute, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';

const host = 'www.editgoo.com';
const origin = 'https://' + host;
const key = '1c1bbf4186c848ed90723ee7a73f89ed';
const keyLocation = origin + '/' + key + '.txt';
const endpoint = 'https://api.indexnow.org/indexnow';
const shaPattern = /^[0-9a-f]{40}$/;
const batchSize = 100;
const minimumDelay = 1000;
const maxAttempts = 3;
const maxInlineDelay = 10000;

function pageMap(pairs) {
  if (!Array.isArray(pairs)) throw new Error('Missing release URL inventory.');
  const urls = new Map();
  for (const { url, version } of pairs) {
    const path = typeof url === 'string' && url.startsWith(origin) ? url.slice(origin.length) : null;
    if (path === null || (path && !/^(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)+$/.test(path)) ||
        /^\/(?:api|admin|dashboard|login|register|forgot-password)(?:\/|$)/.test(path) ||
        urls.has(url) || typeof version !== 'string' || !Number.isFinite(Date.parse(version)) ||
        new Date(version).toISOString() !== version) {
      throw new Error('Invalid or duplicate canonical URL or content revision.');
    }
    urls.set(url, version);
  }
  return urls;
}

function sitemapEntries(xml) {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => ({
    url: entry.match(/<loc>([^<]+)<\/loc>/)?.[1],
    version: entry.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1],
  }));
}

function retryDelay(header, now) {
  if (!header) return 0;
  if (/^\d+$/.test(header)) {
    const milliseconds = Number(header) * 1000;
    return Number.isSafeInteger(milliseconds) && milliseconds < 8.64e15 - now ? milliseconds : 0;
  }
  const parsed = Date.parse(header);
  return Number.isFinite(parsed) ? Math.max(0, parsed - now) : 0;
}

const responses = {
  200: 'accepted', 202: 'accepted; key validation pending', 400: 'invalid request',
  403: 'key validation failed', 422: 'URL or key outside host scope', 429: 'rate limited',
};

function responseTag(html, tag, attribute, value) {
  const tags = html.match(new RegExp('<' + tag + '\\b[^>]*>', 'gi')) ?? [];
  for (const element of tags) {
    const attributes = Object.fromEntries([...element.matchAll(/\s([\w-]+)\s*=\s*"([^"]*)"/g)]
      .map(([, name, text]) => [name.toLowerCase(), text]));
    if (attributes[attribute] === value) return attributes;
  }
}

export async function runIndexNow({
  release, mode, confirmed, statePath, fetcher = fetch, sleep = delay, now = Date.now, log = console.log,
}) {
  if (!shaPattern.test(release) || !statePath || !isAbsolute(statePath) ||
      !['dry-run', 'baseline', 'submit'].includes(mode)) throw new Error('Provide a full commit SHA, absolute state path and valid mode.');
  if (mode !== 'dry-run' && !confirmed) throw new Error('Confirm the successful production deployment before writing state or submitting.');
  const lock = statePath + '.lock';
  const locked = mode !== 'dry-run';
  if (locked) await mkdir(lock);

  const request = (url, options) => fetcher(url, {
    redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(15000), ...options,
  });
  const checked = async (url) => {
    const response = await request(url);
    if (response.status !== 200) throw new Error('Production returned HTTP ' + response.status + ' for ' + url);
    return response;
  };
  const manifest = async () => {
    const value = await (await checked(origin + '/indexnow-release.json')).json();
    if (value.release !== release) throw new Error('Production is not serving the expected release.');
    return pageMap(value.pages);
  };
  const writeState = async (value) => {
    const temp = statePath + '.tmp';
    await writeFile(temp, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
    await rename(temp, statePath);
  };
  const verifyPage = async (url, deleted = false) => {
    const response = await request(url);
    if (deleted) {
      await response.body?.cancel();
      if (response.status !== 404 && response.status !== 410) throw new Error('Deletion is not live for ' + url);
      return;
    }
    if (response.status !== 200) throw new Error('Expected an HTTP 200 for ' + url);
    const html = await response.text();
    const canonical = responseTag(html, 'link', 'rel', 'canonical')?.href;
    const robots = responseTag(html, 'meta', 'name', 'robots')?.content ?? '';
    const pageRelease = responseTag(html, 'meta', 'name', 'editgoo-release')?.content;
    if (canonical?.replace(/\/$/, '') !== url || pageRelease !== release ||
        /\b(?:noindex|none)\b/i.test(robots + ',' + (response.headers.get('x-robots-tag') ?? ''))) {
      throw new Error('Canonical, indexing, or release verification failed for ' + url);
    }
  };

  try {
    let state;
    try { state = JSON.parse(await readFile(statePath, 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (mode === 'baseline' && state) throw new Error('State exists. Baseline initialization will not overwrite it.');
    if (mode === 'submit' && !state) throw new Error('State is missing. Initialize an approved production baseline first.');
    const versions = state ? pageMap(state.pages) : new Map();
    if (state && (state.schema !== 1 || !shaPattern.test(state.lastProcessedRelease) ||
        !Number.isFinite(state.retryAfter) || state.retryAfter < 0)) throw new Error('Invalid IndexNow state.');
    if (mode === 'submit' && state.retryAfter > now()) {
      throw new Error('IndexNow cooldown until ' + new Date(state.retryAfter).toISOString());
    }

    const live = await manifest();
    const listed = pageMap(sitemapEntries(await (await checked(origin + '/sitemap.xml')).text()));
    if (live.size === 0 || live.size !== listed.size || [...live].some(([url, revision]) => listed.get(url) !== revision)) {
      throw new Error('Live sitemap does not match the release inventory.');
    }
    if ((await (await checked(keyLocation)).text()).trim() !== key) throw new Error('Production IndexNow key does not match.');
    await verifyPage(origin);
    const snapshot = (pages) => [...pages].map(([url, version]) => ({ url, version }));
    if (!state) {
      log('Baseline: ' + live.size + ' live canonical URLs. No IndexNow submission.');
      if (mode === 'baseline') await writeState({ schema: 1, lastProcessedRelease: release, retryAfter: 0, pages: snapshot(live) });
      return [];
    }

    const changes = [
      ...[...live].filter(([url, revision]) => versions.get(url) !== revision)
        .map(([url, revision]) => ({ url, revision, kind: versions.has(url) ? 'updated' : 'added' })),
      ...[...versions.keys()].filter((url) => !live.has(url)).map((url) => ({ url, kind: 'deleted' })),
    ];
    log('Release ' + release + ': ' + changes.length + ' changed URLs (' + mode + ').');
    for (const change of changes) log(change.kind + ' ' + change.url);
    for (let start = 0; start < changes.length; start += 5) {
      await Promise.all(changes.slice(start, start + 5).map(({ url, kind }) => verifyPage(url, kind === 'deleted')));
    }
    if (mode === 'dry-run') return changes;
    if (!changes.length && state.lastProcessedRelease === release) return changes;
    if (changes.length && state.lastProcessedRelease === release) throw new Error('Already processed release has a different inventory. Deploy a new commit.');

    for (let start = 0; start < changes.length; start += batchSize) {
      const batch = changes.slice(start, start + batchSize);
      if (start) await sleep(minimumDelay);
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        // Recheck before every POST, including retries, in case a deployment superseded the approved release.
        const current = await manifest();
        if (current.size !== live.size || [...live].some(([url, version]) => current.get(url) !== version)) {
          throw new Error('Release inventory changed during verification.');
        }
        let response;
        try {
          response = await request(endpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
            body: JSON.stringify({ host, key, keyLocation, urlList: batch.map(({ url }) => url) }),
          });
        } catch (error) {
          log('IndexNow attempt ' + attempt + ': network error (' + error.name + ').');
        }
        const status = response?.status;
        const wait = Math.max(minimumDelay * 2 ** (attempt - 1), retryDelay(response?.headers.get('retry-after'), now()));
        await response?.body?.cancel();
        if (status) log('IndexNow attempt ' + attempt + ': HTTP ' + status + ' (' + (responses[status] ?? 'unexpected response') + ') for ' + batch.length + ' URLs.');
        if (status === 200 || status === 202) {
          for (const { url, revision, kind } of batch) {
            if (kind === 'deleted') versions.delete(url); else versions.set(url, revision);
          }
          state = { ...state, retryAfter: 0, pages: snapshot(versions) };
          await writeState(state);
          break;
        }
        const retryable = !status || status === 429 || (status >= 500 && status <= 599);
        if (status === 429 || (retryable && wait > maxInlineDelay)) {
          state = { ...state, retryAfter: now() + wait };
          await writeState(state);
        }
        if (!retryable || attempt === maxAttempts || wait > maxInlineDelay) throw new Error('IndexNow did not accept the batch. Correct the failure or retry after the cooldown.');
        await sleep(wait);
      }
    }
    await writeState({ ...state, lastProcessedRelease: release, retryAfter: 0, pages: snapshot(live) });
    return changes;
  } finally {
    if (locked) await rmdir(lock);
  }
}

async function main() {
  const { values } = parseArgs({ options: {
    release: { type: 'string' }, state: { type: 'string' }, 'dry-run': { type: 'boolean' },
    baseline: { type: 'boolean' }, submit: { type: 'boolean' }, 'deployment-confirmed': { type: 'boolean' },
  } });
  if ([values['dry-run'], values.baseline, values.submit].filter(Boolean).length > 1) throw new Error('Choose one mode.');
  await runIndexNow({
    release: values.release, statePath: values.state, confirmed: values['deployment-confirmed'],
    mode: values.baseline ? 'baseline' : values.submit ? 'submit' : 'dry-run',
  });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch(error => { console.error('IndexNow:', error.message); process.exitCode = 1; });
}

