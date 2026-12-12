#!/usr/bin/env node
// Runs the browser smoke tests in _shared/tests/<folder>.test.mjs (development only).
//   node scripts/test-all.mjs            every test file
//   node scripts/test-all.mjs 07 12      only these extensions
// Needs `npm install` in _shared/tools (puppeteer-core) and Chrome or Edge (EG_BROWSER=edge, or EG_BROWSER_PATH).
// Writes _shared/tests/results.json and prints a summary. At most EG_TEST_SLOTS browsers (default 2) run at once.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TESTS = path.join(ROOT, '_shared', 'tests');
const wanted = process.argv.slice(2);
const files = fs.readdirSync(TESTS).filter((f) => /^\d\d-.*\.test\.mjs$/.test(f))
  .filter((f) => !wanted.length || wanted.some((w) => f.startsWith(`${w.padStart(2, '0')}-`) || f.startsWith(w)))
  .sort();
const parallel = Math.max(1, Number(process.env.EG_TEST_SLOTS || 2));

function run(file) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(process.execPath, ['--test', '--test-reporter=spec', '--test-timeout=600000', path.join(TESTS, file)], { cwd: ROOT, env: process.env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    const timer = setTimeout(() => child.kill(), 15 * 60000);
    child.on('close', (code) => {
      clearTimeout(timer);
      const num = (name) => Number(out.match(new RegExp(`^ℹ ${name} (\\d+)`, 'm'))?.[1] ?? NaN);
      const failures = [...out.matchAll(/^\s*✖ (.+)$/gm)].map((m) => m[1].trim()).filter((t, i, a) => a.indexOf(t) === i && !/^failing tests:?$/i.test(t));
      resolve({ file, folder: file.replace(/\.test\.mjs$/, ''), exitCode: code, tests: num('tests'), pass: num('pass'), fail: num('fail'), skipped: num('skipped'), ms: Date.now() - started, failures, output: out.slice(-6000) });
    });
  });
}

const queue = [...files];
const results = [];
await Promise.all(Array.from({ length: Math.min(parallel, queue.length) }, async () => {
  while (queue.length) {
    const file = queue.shift();
    const r = await run(file);
    results.push(r);
    const ok = r.exitCode === 0 && r.fail === 0;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.folder.padEnd(30)} ${Number.isNaN(r.pass) ? '?' : r.pass}/${Number.isNaN(r.tests) ? '?' : r.tests} passed  ${(r.ms / 1000).toFixed(0)}s`);
    if (!ok) for (const f of r.failures.slice(0, 8)) console.log(`      ✖ ${f}`);
  }
}));
results.sort((a, b) => a.file.localeCompare(b.file));
fs.writeFileSync(path.join(TESTS, 'results.json'), JSON.stringify({ when: new Date().toISOString(), browser: process.env.EG_BROWSER || 'chrome', results }, null, 2));
const passed = results.filter((r) => r.exitCode === 0 && r.fail === 0).length;
console.log(`\n${passed}/${results.length} test files passed. Details: _shared/tests/results.json`);
process.exitCode = passed === results.length ? 0 : 1;
