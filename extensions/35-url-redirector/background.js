/* Editgoo URL Redirector – service worker: turns the saved rules into Chrome declarativeNetRequest dynamic rules. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/redirect.js');

async function rebuildNow() {
  const { rules = [], enabled = true } = await chrome.storage.local.get(['rules', 'enabled']);
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map((r) => r.id);
  // Earlier rules in the list win: give them a higher priority.
  const addRules = enabled ? rules.map((r, i) => (r.enabled === false ? null : UR.toDnr(r, rules.length - i + 1))).filter(Boolean) : [];
  const ruleErrors = {};
  try {
    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules });
  } catch {
    // One bad rule makes the whole update fail: add them one by one and remember which ones Chrome refused.
    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds });
    for (const rule of addRules) {
      try { await chrome.declarativeNetRequest.updateDynamicRules({ addRules: [rule] }); } catch (err) { ruleErrors[rule.id] = String(err && err.message || err); }
    }
  }
  await chrome.storage.local.set({ ruleErrors });
  return { active: addRules.length - Object.keys(ruleErrors).length, errors: ruleErrors };
}

let chain = Promise.resolve();
function rebuild() {
  const run = chain.then(rebuildNow);
  chain = run.catch((err) => console.warn('Editgoo Redirector: could not update rules', err && err.message));
  return run;
}

chrome.runtime.onInstalled.addListener(() => rebuild());
chrome.runtime.onStartup.addListener(() => rebuild());
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.rules || changes.enabled)) rebuild();
});
self.rebuild = rebuild; // for tests
