/* Editgoo Cookie Manager – service worker: tracker blocking switch, trusted-site allow rules, auto-clean at start-up. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/site.js');
const RULESET = 'trackers';

async function applyBlockingNow() {
  const { blocking = true, allowTrackers = [] } = await chrome.storage.local.get(['blocking', 'allowTrackers']);
  await chrome.declarativeNetRequest.updateEnabledRulesets(blocking ? { enableRulesetIds: [RULESET] } : { disableRulesetIds: [RULESET] });
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existing.map((r) => r.id),
    addRules: allowTrackers.map((site, i) => ({
      id: i + 1,
      priority: 100,
      action: { type: 'allowAllRequests' },
      condition: { requestDomains: [site], resourceTypes: ['main_frame', 'sub_frame'] },
    })),
  });
  await chrome.declarativeNetRequest.setExtensionActionOptions({ displayActionCountAsBadgeText: blocking });
}

/**
 * Delete the cookies of every site except the keep list. Only runs when the user turned auto-clean on (after the
 * consent screen) or pressed "Clean now" (force), and only with the optional browsingData permission.
 */
async function autoClean({ force = false } = {}) {
  const { autoClean: on = false, keepCookies = [] } = await chrome.storage.local.get(['autoClean', 'keepCookies']);
  if (!force && !on) return null;
  if (!(await chrome.permissions.contains({ permissions: ['browsingData'] }))) return null;
  const options = { since: 0 };
  if (keepCookies.length) options.excludeOrigins = CM.keepOrigins(keepCookies);
  await chrome.browsingData.remove(options, { cookies: true });
  const result = { at: Date.now(), kept: keepCookies.length, manual: force };
  await chrome.storage.local.set({ lastClean: result });
  return result;
}

let chain = Promise.resolve();
function applyBlocking() {
  const run = chain.then(applyBlockingNow);
  chain = run.catch((err) => console.warn('Editgoo Cookie Manager:', err && err.message));
  return run;
}

chrome.runtime.onInstalled.addListener(() => applyBlocking());
chrome.runtime.onStartup.addListener(() => { applyBlocking(); autoClean(); });
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.blocking || changes.allowTrackers)) applyBlocking();
});
self.autoClean = autoClean; // for tests and the popup's "Clean now"
self.applyBlocking = applyBlocking;
