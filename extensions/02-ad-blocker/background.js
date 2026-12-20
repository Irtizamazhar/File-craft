/* Editgoo Ad Blocker – service worker: global pause, per-site allow rules, badge count, optional ad-box hiding. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/site-access.js');

const RULESET = 'ads';
const ALLOW_PRIORITY = 100; // beats the block rules (priority 1)

/** Make Chrome's state match storage: ruleset on/off, one allowAllRequests rule per allowed site, badge. */
async function applyStateNow() {
  const { paused = false, allowSites = [] } = await chrome.storage.local.get(['paused', 'allowSites']);
  await chrome.declarativeNetRequest.updateEnabledRulesets(paused ? { disableRulesetIds: [RULESET] } : { enableRulesetIds: [RULESET] });
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existing.map((r) => r.id),
    addRules: allowSites.map((site, i) => ({
      id: i + 1,
      priority: ALLOW_PRIORITY,
      action: { type: 'allowAllRequests' },
      condition: { requestDomains: [site], resourceTypes: ['main_frame', 'sub_frame'] },
    })),
  });
  await chrome.declarativeNetRequest.setExtensionActionOptions({ displayActionCountAsBadgeText: !paused });
  await chrome.action.setBadgeBackgroundColor({ color: paused ? '#8b93a7' : '#d52e43' });
  await chrome.action.setBadgeText({ text: paused ? 'off' : '' });
}

// Optional "hide empty ad boxes": a small CSS-only content script on the sites the user allowed.
const SCRIPTS = [{ id: 'hide-ad-boxes', js: ['content/cosmetic.js'], runAt: 'document_start', allFrames: true }];

let chain = Promise.resolve();
function queue(fn) {
  const run = chain.then(fn);
  chain = run.catch((err) => console.warn('Editgoo Ad Blocker:', err && err.message));
  return run;
}
const applyState = () => queue(applyStateNow);
const syncScripts = () => queue(() => SiteAccess.syncContentScripts(SCRIPTS));

chrome.runtime.onInstalled.addListener(() => { applyState(); syncScripts(); });
chrome.runtime.onStartup.addListener(() => { applyState(); syncScripts(); });
chrome.permissions.onAdded.addListener(syncScripts);
chrome.permissions.onRemoved.addListener(syncScripts);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.paused || changes.allowSites)) applyState();
});

self.applyState = applyState; // for tests
self.syncScripts = syncScripts;
