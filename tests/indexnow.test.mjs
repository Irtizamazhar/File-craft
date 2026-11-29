import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runIndexNow } from '../scripts/indexnow.mjs';

const origin = 'https://www.editgoo.com';
const api = 'https://api.indexnow.org/indexnow';
const key = '1c1bbf4186c848ed90723ee7a73f89ed';
const first = 'a'.repeat(40);
const second = 'b'.repeat(40);
const third = 'c'.repeat(40);
const oldVersion = '2026-11-28T00:00:00.000Z';
const newVersion = '2026-11-29T08:00:24.000Z';
const homepage = { url: origin, version: oldVersion };
const before = [homepage, { url: origin + '/update', version: oldVersion }, { url: origin + '/delete', version: oldVersion }];
const after = [homepage, { url: origin + '/update', version: newVersion }, { url: origin + '/add', version: newVersion }];

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'editgoo-indexnow-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const statePath = join(directory, 'state.json');
  let pages = before, deployment = first, stale, undeleted, wrongKey, wrongSitemap, noindex;
  const posts = [], waits = [], statuses = [], logs = [];
  let clock = 1_000_000;
  const fetcher = async (url, options) => {
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(options.redirect, 'manual');
    if (url === api) {
      assert.equal(options.method, 'POST');
      posts.push(JSON.parse(options.body));
      const next = statuses.shift() ?? 200;
      if (next === 'timeout') throw new DOMException('Timed out', 'TimeoutError');
      return new Response(null, typeof next === 'number' ? { status: next } : next);
    }
    if (url === origin + '/indexnow-release.json') return Response.json({ release: deployment, pages });
    if (url === origin + '/sitemap.xml') {
      return new Response('<urlset>' + (wrongSitemap ? before : pages).map(({ url, version }) =>
        '<url><loc>' + url + '</loc><lastmod>' + version + '</lastmod></url>').join('') + '</urlset>');
    }
    if (url === origin + '/' + key + '.txt') return new Response(wrongKey ? 'wrong' : key);
    if (!pages.some(p => p.url === url) && url !== undeleted) return new Response(null, { status: 410 });
    return new Response('<link href="' + (url === origin ? url + '/' : url) + '" rel="canonical"/>' +
      '<meta name="editgoo-release" content="' + (stale === url ? first : deployment) + '"/>' +
      '<meta name="robots" content="' + (noindex === url ? 'noindex' : 'index, follow') + '"/>');
  };
  return {
    posts, waits, statuses, logs, fetcher,
    live(options) {
      ({ pages, deployment, stale, undeleted, wrongKey, wrongSitemap, noindex } = options);
    },
    read: async () => JSON.parse(await readFile(statePath, 'utf8')),
    run: (mode, release = deployment, confirmed = true, extra = {}) => runIndexNow({
      mode, release, confirmed, statePath, fetcher, log: (value) => logs.push(value),
      now: () => clock, sleep: async (ms) => { waits.push(ms); clock += ms; }, ...extra,
    }),
    statePath,
  };
}

test('bootstraps without posting, previews the delta, and persists only accepted changes', async (t) => {
  const f = await fixture(t);
  await assert.rejects(f.run('submit'), /baseline/);
  await f.run('baseline');
  await assert.rejects(f.run('baseline'), /will not overwrite/);
  const baseline = await f.read();
  f.live({ pages: after, deployment: second });
  const preview = await f.run('dry-run', second, false);
  assert.deepEqual(preview.map(x => x.kind).sort(), ['added', 'deleted', 'updated']);
  assert.deepEqual(await f.read(), baseline);
  assert.equal(f.posts.length, 0);
  f.statuses.push(202);
  await f.run('submit');
  assert.deepEqual(f.posts[0], {
    host: 'www.editgoo.com', key, keyLocation: origin + '/' + key + '.txt',
    urlList: [origin + '/update', origin + '/add', origin + '/delete'],
  });
  assert.deepEqual((await f.read()).pages, after);
  assert.equal((await f.read()).lastProcessedRelease, second);
  assert.ok(f.logs.some(line => line.includes('key validation pending')));
  await f.run('submit');
  f.live({ pages: after, deployment: third });
  await f.run('submit');
  assert.equal(f.posts.length, 1);
  assert.equal((await f.read()).lastProcessedRelease, third);
});

test('blocks unconfirmed, failed and partially live deployments before any POST', async (t) => {
  const f = await fixture(t);
  await f.run('baseline');
  await assert.rejects(f.run('submit', second, false), /Confirm/);
  await assert.rejects(f.run('submit', second), /expected release/);
  for (const [condition, expected] of [
    [{ stale: origin + '/update' }, /release verification/],
    [{ noindex: origin + '/add' }, /indexing/],
    [{ undeleted: origin + '/delete' }, /Deletion/],
    [{ wrongSitemap: true }, /sitemap/],
    [{ wrongKey: true }, /key does not match/],
  ]) {
    f.live({ pages: after, deployment: second, ...condition });
    await assert.rejects(f.run('submit'), expected);
  }
  assert.equal(f.posts.length, 0);
  assert.equal((await f.read()).lastProcessedRelease, first);
});

test('validates canonical host, private paths, duplicates and revisions before any POST', async (t) => {
  const f = await fixture(t);
  await f.run('baseline');
  for (const page of [
    { url: 'https://editgoo.com/add', version: newVersion },
    { url: origin + '/api/private', version: newVersion },
    homepage,
    { url: origin + '/add', version: '2026-02-30' },
  ]) {
    f.live({ pages: [...after, page], deployment: second });
    await assert.rejects(f.run('submit'), /Invalid or duplicate/);
  }
  assert.equal(f.posts.length, 0);
});

test('permanent API errors are logged and never retried', async (t) => {
  const f = await fixture(t);
  await f.run('baseline');
  f.live({ pages: after, deployment: second });
  for (const status of [400, 403, 422]) {
    f.statuses.push(status);
    await assert.rejects(f.run('submit'), /did not accept/);
    assert.ok(f.logs.some(line => line.includes('HTTP ' + status)));
  }
  assert.equal(f.posts.length, 3);
  assert.deepEqual(f.waits, []);
  assert.equal((await f.read()).lastProcessedRelease, first);
});

test('retries timeouts, server errors and throttling within a bounded budget', async (t) => {
  const f = await fixture(t);
  await f.run('baseline');
  f.live({ pages: after, deployment: second });
  f.statuses.push('timeout', 503, 503);
  await assert.rejects(f.run('submit'), /did not accept/);
  assert.equal(f.posts.length, 3);
  f.statuses.push({ status: 429, headers: { 'Retry-After': '3' } }, 200);
  await f.run('submit');
  assert.deepEqual(f.waits, [1000, 2000, 3000]);
  assert.equal((await f.read()).lastProcessedRelease, second);
});

test('persists a long Retry-After instead of sending another request', async (t) => {
  const f = await fixture(t);
  await f.run('baseline');
  f.live({ pages: after, deployment: second });
  f.statuses.push({ status: 429, headers: { 'Retry-After': '120' } });
  await assert.rejects(f.run('submit'), /cooldown/);
  await assert.rejects(f.run('submit'), /cooldown until/);
  assert.equal(f.posts.length, 1);
  assert.equal((await f.read()).lastProcessedRelease, first);
});

test('resumes after a partial batch failure without replaying accepted URLs', async (t) => {
  const f = await fixture(t);
  await f.run('baseline');
  const added = Array.from({ length: 101 }, (_, index) => ({ url: origin + '/entry-' + index, version: newVersion }));
  f.live({ pages: [...before, ...added], deployment: second });
  f.statuses.push(200, 422);
  await assert.rejects(f.run('submit'), /did not accept/);
  assert.equal((await f.read()).lastProcessedRelease, first);
  await f.run('submit');
  assert.deepEqual(f.posts.map(x => x.urlList.length), [100, 1, 1]);
  assert.deepEqual(f.posts[1], f.posts[2]);
  assert.deepEqual(f.waits, [1000]);
  assert.equal((await f.read()).lastProcessedRelease, second);
});

test('corrupt state does not become an empty baseline', async (t) => {
  const f = await fixture(t);
  await writeFile(f.statePath, '{bad');
  await assert.rejects(f.run('submit'), SyntaxError);
  assert.equal(f.posts.length, 0);
});

test('a concurrent execution cannot post against the same state', async (t) => {
  const f = await fixture(t);
  await f.run('baseline');
  f.live({ pages: after, deployment: second });
  await mkdir(f.statePath + '.lock');
  await assert.rejects(f.run('submit'), { code: 'EEXIST' });
  assert.equal(f.posts.length, 0);
});

test('rechecks the release before a POST if another deployment takes over', async (t) => {
  const f = await fixture(t);
  await f.run('baseline');
  f.live({ pages: after, deployment: second });
  let checks = 0;
  const fetcher = (url, options) => {
    if (url.endsWith('/indexnow-release.json') && ++checks === 2) f.live({ pages: after, deployment: third });
    return f.fetcher(url, options);
  };
  await assert.rejects(f.run('submit', second, true, { fetcher }), /expected release/);
  assert.equal(f.posts.length, 0);
});

