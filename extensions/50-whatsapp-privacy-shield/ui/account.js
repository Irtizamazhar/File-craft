/* Editgoo account check. Every Editgoo extension is free; it works while its user is signed in at www.editgoo.com and
   has activated it there. scripts/release.mjs copies this file into each extension's ui/ folder: edit only
   _shared/ui/account.js. It loads first in the service worker and in every extension page.

   What is sent: the extension's name, whether it is being used now, and the browser's Editgoo sign-in cookie, to
   https://www.editgoo.com/api/extensions/status. Never a page address, page content or anything typed. */
(() => {
  'use strict';
  const SLUG = '50-whatsapp-privacy-shield';
  const NAME = 'Editgoo Privacy Shield';
  const SITE = 'https://www.editgoo.com';
  const ORIGIN = `${SITE}/*`;
  const ACTIVATE = `${SITE}/extensions?activate=${SLUG}`;
  const KEY = 'egAccount'; // { authenticated, active, checked }
  const PAUSED = 'egPaused'; // content scripts and network rules put aside while the extension is locked
  const MISSED = 'egMissed'; // start-up and alarms that came while the extension was locked
  const ALARM = 'egAccountCheck';
  const MINUTE = 60000;
  const OFFLINE = 7 * 24 * 60 * MINUTE; // how long the last confirmed sign-in counts when Editgoo cannot be reached
  const page = typeof document !== 'undefined';
  const local = chrome.storage.local;

  // ---------------------------------------------------------------- account state
  let account = null;
  const unlockedBy = (a) => !!(a && a.authenticated === true && a.active === true && Date.now() - a.checked < OFFLINE && a.checked <= Date.now() + 5 * MINUTE);
  const unlocked = () => unlockedBy(account);
  const ready = local.get(KEY).then((data) => { account = data[KEY] || null; }, () => {});
  const locked = (work) => navigator.locks.request('editgoo-account', work);

  let checking = null;
  let reachable = true;
  let tried = 0;
  /** Asks Editgoo. Only a clear answer changes the state; an error page or no connection keeps the last one. */
  function check(use = false) {
    if (checking && (checking.use || !use)) return checking.promise;
    const entry = { use };
    tried = Date.now();
    entry.promise = (async () => {
      let answer = null;
      try {
        const response = await fetch(`${SITE}/api/extensions/status?slug=${SLUG}${use ? '&use=1' : ''}`, { credentials: 'include', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000) });
        const data = response.ok ? await response.json() : null;
        if (data && typeof data.authenticated === 'boolean' && typeof data.active === 'boolean') answer = data;
      } catch { /* offline, blocked or temporarily unavailable */ }
      await ready;
      reachable = !!answer;
      if (answer) {
        account = { authenticated: answer.authenticated, active: answer.authenticated && answer.active, checked: Date.now() };
        await local.set({ [KEY]: account }).catch(() => {});
      }
      await apply();
      return unlocked();
    })().finally(() => { if (checking === entry) checking = null; });
    checking = entry;
    return entry.promise;
  }

  // ---------------------------------------------------------------- features that run on their own
  const scripting = chrome.scripting;
  const dnr = chrome.declarativeNetRequest;
  const real = {};
  const hold = (api, name) => { if (api && typeof api[name] === 'function') real[name] = api[name].bind(api); };
  for (const name of ['registerContentScripts', 'updateContentScripts', 'unregisterContentScripts', 'getRegisteredContentScripts']) hold(scripting, name);
  for (const name of ['updateDynamicRules', 'getDynamicRules', 'updateEnabledRulesets', 'getEnabledRulesets']) hold(dnr, name);

  const paused = async () => (await local.get(PAUSED))[PAUSED] || null;
  const merge = (list, added, key) => [...list.filter((old) => !added.some((item) => item[key] === old[key])), ...added];

  async function pause() {
    chrome.tts?.stop();
    await chrome.offscreen?.closeDocument().catch(() => {}); // no document is open
    const was = await paused();
    const scripts = real.getRegisteredContentScripts ? await real.getRegisteredContentScripts() : [];
    const rules = real.getDynamicRules ? await real.getDynamicRules() : [];
    const sets = real.getEnabledRulesets ? await real.getEnabledRulesets() : [];
    if (was && !scripts.length && !rules.length && !sets.length) return;
    await local.set({ [PAUSED]: { scripts: merge(was?.scripts || [], scripts, 'id'), rules: merge(was?.rules || [], rules, 'id'), sets: [...new Set([...(was?.sets || []), ...sets])] } });
    if (scripts.length) await real.unregisterContentScripts({ ids: scripts.map((s) => s.id) });
    if (rules.length) await real.updateDynamicRules({ removeRuleIds: rules.map((r) => r.id) });
    if (sets.length) await real.updateEnabledRulesets({ disableRulesetIds: sets });
  }
  async function resume() {
    const was = await paused();
    if (!was) return;
    if (was.scripts.length) {
      const now = new Set((await real.getRegisteredContentScripts()).map((s) => s.id));
      for (const script of was.scripts) if (!now.has(script.id)) await real.registerContentScripts([script]).catch((err) => console.warn('Editgoo: a page script was not restored', err));
    }
    if (was.rules.length) await real.updateDynamicRules({ removeRuleIds: was.rules.map((r) => r.id), addRules: was.rules }).catch((err) => console.warn('Editgoo: rules were not restored', err));
    if (was.sets.length) await real.updateEnabledRulesets({ enableRulesetIds: was.sets });
    await local.remove(PAUSED);
  }

  // While locked, the extension's own calls change the list that is put aside instead of the browser.
  const guard = (api, name, whilePaused) => {
    if (!real[name]) return;
    api[name] = async (arg) => {
      await ready;
      return locked(async () => {
        if (unlocked()) { await resume(); return arg === undefined ? real[name]() : real[name](arg); }
        await pause();
        const state = (await paused()) || { scripts: [], rules: [], sets: [] };
        const result = whilePaused(state, arg || {});
        if (!name.startsWith('get')) await local.set({ [PAUSED]: state });
        return result;
      });
    };
  };
  const chosen = (ids) => (s) => !ids || ids.includes(s.id);
  guard(scripting, 'registerContentScripts', (s, list) => { s.scripts = merge(s.scripts, list, 'id'); });
  guard(scripting, 'updateContentScripts', (s, list) => { s.scripts = s.scripts.map((old) => ({ ...old, ...(list.find((x) => x.id === old.id) || {}) })); });
  guard(scripting, 'unregisterContentScripts', (s, { ids }) => { s.scripts = s.scripts.filter((x) => !chosen(ids)(x)); });
  guard(scripting, 'getRegisteredContentScripts', (s, { ids }) => s.scripts.filter(chosen(ids)));
  guard(dnr, 'getDynamicRules', (s, { ruleIds }) => s.rules.filter(chosen(ruleIds)));
  guard(dnr, 'updateDynamicRules', (s, { removeRuleIds = [], addRules = [] }) => { s.rules = merge(s.rules.filter((r) => !removeRuleIds.includes(r.id)), addRules, 'id'); });
  guard(dnr, 'getEnabledRulesets', (s) => s.sets);
  guard(dnr, 'updateEnabledRulesets', (s, { disableRulesetIds = [], enableRulesetIds = [] }) => { s.sets = [...new Set([...s.sets.filter((id) => !disableRulesetIds.includes(id)), ...enableRulesetIds])]; });

  // The access to www.editgoo.com is only for this check: extensions must not treat it as a site chosen by the user.
  const getAll = chrome.permissions.getAll.bind(chrome.permissions);
  chrome.permissions.getAll = async () => { const all = await getAll(); return { ...all, origins: (all.origins || []).filter((o) => o !== ORIGIN) }; };

  let shown = () => {};
  let replay = async () => {};
  async function apply() {
    await ready;
    await locked(() => (unlocked() ? resume() : pause())).catch((err) => console.warn('Editgoo: account state was not fully applied', err));
    shown();
    if (unlocked()) await replay();
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[KEY]) return;
    account = changes[KEY].newValue || null;
    void apply();
  });

  // ---------------------------------------------------------------- service worker
  if (!page) {
    const startup = [];
    const alarms = [];
    const miss = (change) => locked(async () => {
      const data = (await local.get(MISSED))[MISSED] || { startup: false, alarms: [] };
      change(data);
      await local.set({ [MISSED]: data });
    });
    replay = async () => {
      const data = await locked(async () => {
        const found = (await local.get(MISSED))[MISSED];
        if (found) await local.remove(MISSED);
        return found;
      });
      if (!data) return;
      if (data.startup) for (const listener of startup) listener();
      for (const name of data.alarms) for (const listener of alarms) listener({ name, scheduledTime: Date.now() });
    };

    /** A person started this. A click is never stopped by a slow connection: the last answer is used after 3 seconds. */
    async function userAllowed() {
      await ready;
      const recent = account && Date.now() - account.checked < MINUTE;
      if (unlocked() && recent) { void check(true); return true; }
      const result = check(true);
      return Promise.race([result, new Promise((resolve) => { setTimeout(() => resolve(unlocked()), 3000); })]);
    }
    const openSite = () => chrome.tabs.create({ url: ACTIVATE });
    const allowed = async () => {
      await ready;
      if ((!account || Date.now() - account.checked > 30 * MINUTE) && Date.now() - tried > 5 * MINUTE) void check();
      return unlocked();
    };

    const wrap = (event, build) => {
      if (!event) return;
      const add = event.addListener.bind(event);
      event.addListener = (listener, ...rest) => add(build(listener), ...rest);
    };
    const byUser = (listener) => (...args) => { void userAllowed().then((ok) => (ok ? listener(...args) : openSite())); };
    const quiet = (listener) => (...args) => { void allowed().then((ok) => { if (ok) listener(...args); }); };
    // Messages and download names need an answer, so the channel stays open until the saved state has been read.
    const answering = (refuse) => (listener) => (...args) => {
      const respond = args[args.length - 1];
      if (unlocked()) { void allowed(); return listener(...args); } // the usual case: nothing changes for the listener
      void allowed().then((ok) => (ok ? listener(...args) : refuse(respond)));
      return true;
    };

    for (const event of [chrome.action?.onClicked, chrome.contextMenus?.onClicked, chrome.commands?.onCommand, chrome.notifications?.onClicked, chrome.omnibox?.onInputEntered]) wrap(event, byUser);
    for (const event of [chrome.omnibox?.onInputStarted, chrome.omnibox?.onInputChanged, chrome.idle?.onStateChanged, chrome.downloads?.onErased,
      ...['onCreated', 'onUpdated', 'onRemoved', 'onActivated', 'onReplaced', 'onAttached', 'onDetached', 'onMoved', 'onZoomChange'].map((name) => chrome.tabs[name]),
      ...['onCreated', 'onRemoved', 'onFocusChanged'].map((name) => chrome.windows?.[name])]) wrap(event, quiet);
    wrap(chrome.runtime.onMessage, answering((respond) => respond({ error: `Sign in to Editgoo and activate ${NAME} to use it.`, locked: true })));
    wrap(chrome.downloads?.onDeterminingFilename, answering((suggest) => suggest()));
    wrap(chrome.runtime.onStartup, (listener) => {
      startup.push(listener);
      return () => { void allowed().then((ok) => (ok ? listener() : miss((data) => { data.startup = true; }))); };
    });
    if (chrome.alarms) {
      const onAlarm = chrome.alarms.onAlarm.addListener.bind(chrome.alarms.onAlarm);
      wrap(chrome.alarms.onAlarm, (listener) => {
        alarms.push(listener);
        return (alarm) => {
          if (alarm.name === ALARM) return;
          void allowed().then((ok) => (ok ? listener(alarm) : miss((data) => { if (!data.alarms.includes(alarm.name)) data.alarms.push(alarm.name); })));
        };
      });
      onAlarm((alarm) => { if (alarm.name === ALARM) void check(); });
      void chrome.alarms.get(ALARM).then((found) => found || chrome.alarms.create(ALARM, { periodInMinutes: 30 }));
    }
    void ready.then(() => (account ? apply() : check()));
    return;
  }

  // ---------------------------------------------------------------- extension pages
  const root = document.documentElement;
  root.style.opacity = '0'; // until the saved state has been read (a few milliseconds)
  let host = null;
  let title; let text; let link; let access;
  const el = (tag, props, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };

  function build() {
    host = document.createElement('editgoo-account');
    const shadow = host.attachShadow({ mode: 'open' });
    title = el('h1', { id: 'title' });
    text = el('p', { id: 'text' });
    link = el('a', { href: ACTIVATE, target: '_blank', rel: 'noopener noreferrer', id: 'activate' });
    access = el('button', { type: 'button', id: 'access', hidden: true, textContent: 'Allow access to www.editgoo.com' });
    access.addEventListener('click', () => { chrome.permissions.request({ origins: [ORIGIN] }).then(() => check(true), () => {}); });
    const again = el('button', { type: 'button', id: 'again', textContent: 'Check again' });
    again.addEventListener('click', () => { void check(true); });
    const box = el('section', {}, el('img', { src: chrome.runtime.getURL('icons/icon48.png'), alt: '', width: 48, height: 48 }), title, text, link, access, again);
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'title');
    box.setAttribute('aria-describedby', 'text');
    shadow.append(el('style', { textContent: `
:host{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:#fff;color:#14203a;font:15px/1.5 "Segoe UI",Roboto,Arial,sans-serif;overflow:auto;color-scheme:light}
section{display:grid;gap:10px;justify-items:center;text-align:center;padding:20px;max-width:340px;box-sizing:border-box}
h1{font-size:18px;line-height:1.3;margin:0}p{margin:0}
a,button{box-sizing:border-box;min-height:44px;width:100%;display:grid;place-items:center;border-radius:10px;font:600 15px/1.2 inherit;font-family:inherit;padding:8px 16px;cursor:pointer}
a{background:#175cd3;color:#fff;text-decoration:none;border:1px solid #175cd3}button{background:#fff;color:#14203a;border:1px solid #98a2b3}
button[hidden]{display:none}a:focus-visible,button:focus-visible{outline:3px solid #f79009;outline-offset:2px}` }), box);
  }

  let before = null;
  shown = () => {
    const open = unlocked();
    const body = document.body;
    if (!body) return;
    if (open) {
      if (host?.isConnected) {
        host.remove();
        body.inert = false;
        body.style.minHeight = before.height;
        body.style.minWidth = before.width;
        before.focus?.focus?.();
      }
    } else {
      if (!host) build();
      const signedIn = account?.authenticated === true;
      title.textContent = signedIn ? `Activate ${NAME}` : `Sign in to use ${NAME}`;
      text.textContent = !reachable ? 'Editgoo could not be reached to check your account. Check your connection and try again.'
        : signedIn ? 'This free extension is not turned on for your Editgoo account yet.' : 'This extension is free. It needs a free Editgoo account.';
      link.textContent = signedIn ? 'Activate for free' : 'Sign in for free';
      void chrome.permissions.contains({ origins: [ORIGIN] }).then((ok) => { access.hidden = ok; });
      if (!host.isConnected) {
        before = { focus: document.activeElement, height: body.style.minHeight, width: body.style.minWidth };
        body.inert = true;
        body.style.minHeight = '340px';
        body.style.minWidth = '300px';
        root.append(host);
        link.focus();
      }
    }
    root.style.opacity = '';
  };

  // Shortcuts, paste and drop handlers of the page listen on the document, where "inert" does not stop them.
  for (const type of ['keydown', 'keypress', 'keyup', 'paste', 'copy', 'cut', 'drop', 'dragover', 'submit', 'click', 'input', 'change']) {
    window.addEventListener(type, (event) => {
      if (!event.isTrusted || unlocked() || (host && event.composedPath().includes(host))) return;
      event.stopImmediatePropagation();
      if (event.cancelable && event.key !== 'Tab') event.preventDefault();
    }, true);
  }

  const start = () => { void ready.then(() => { shown(); void check(true); }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
  window.addEventListener('focus', () => { void check(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void check(); });
  setInterval(() => { if (!document.hidden && (!unlocked() || Date.now() - account.checked > MINUTE)) void check(); }, 15000);
})();
