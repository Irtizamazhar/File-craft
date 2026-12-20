/* Editgoo Read Aloud – service worker: the speech queue. Text is spoken chunk by chunk (sentences) with
   chrome.tts; word and sentence positions are sent to the page so it can highlight them. State is mirrored in
   chrome.storage.session so the popup can show it and a restarted worker can continue. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/chunker.js');

const DEFAULT_SETTINGS = { voiceName: '', rate: 1, pitch: 1, volume: 1 };
let settings = { ...DEFAULT_SETTINGS };
let state = { status: 'idle', tabId: null, frameId: 0, chunks: [], index: 0, charIndex: 0, source: '', error: '' };
let speakSeq = 0;
let liveUtterance = false; // true when this worker instance started the current utterance (its callbacks are alive)

// Indirection so tests can replace the speech engine (headless Chrome may have no voices).
self.ttsBackend = {
  speak: (text, options) => chrome.tts.speak(text, options),
  stop: () => chrome.tts.stop(),
  pause: () => chrome.tts.pause(),
  resume: () => chrome.tts.resume(),
};
const tts = () => self.ttsBackend;

async function init() {
  const [{ ttsSettings }, { ttsState }] = await Promise.all([
    chrome.storage.local.get('ttsSettings').catch(() => ({})),
    chrome.storage.session.get('ttsState').catch(() => ({})),
  ]);
  settings = { ...DEFAULT_SETTINGS, ...(ttsSettings || {}) };
  if (ttsState) state = { ...state, ...ttsState };
}
const ready = init();

const publicState = () => ({
  status: state.status, index: state.index, total: state.chunks.length, source: state.source, error: state.error,
  text: state.chunks[state.index] || '', tabId: state.tabId,
});
function publish() { chrome.storage.session.set({ ttsState: state }).catch(() => {}); }

function sendToTab(message) {
  if (state.tabId === null || state.tabId === undefined) return;
  chrome.tabs.sendMessage(state.tabId, { type: 'egtts', ...message }, { frameId: state.frameId || 0 }).catch(() => { /* page gone or no page script */ });
}

function speakChunk(i, from = 0) {
  const chunk = state.chunks[i];
  if (chunk === undefined) return finish();
  if (state.status === 'paused') tts().stop();
  const id = ++speakSeq;
  state.index = i;
  state.charIndex = from;
  state.status = 'speaking';
  state.error = '';
  liveUtterance = true;
  const options = {
    rate: settings.rate, pitch: settings.pitch, volume: settings.volume, enqueue: false,
    onEvent: (event) => onTtsEvent(event, id, i, from),
  };
  if (settings.voiceName) options.voiceName = settings.voiceName;
  tts().speak(chunk.slice(from), options);
  sendToTab({ action: 'highlight', index: i, charIndex: from > 0 ? from : -1 });
  publish();
}

function onTtsEvent(event, id, i, offset) {
  if (id !== speakSeq) return; // an older utterance (interrupted on purpose)
  switch (event.type) {
    case 'word':
      state.charIndex = offset + (event.charIndex || 0);
      sendToTab({ action: 'highlight', index: i, charIndex: state.charIndex, length: event.length || 0 });
      break;
    case 'end':
      if (i + 1 < state.chunks.length) speakChunk(i + 1, 0);
      else finish();
      break;
    case 'error':
      finish('error', event.errorMessage || 'The speech engine reported an error.');
      break;
    default:
      break;
  }
}

function finish(status = 'idle', error = '') {
  speakSeq++;
  liveUtterance = false;
  state.status = status;
  state.error = error;
  if (status === 'idle') state.index = Math.max(0, state.chunks.length - 1);
  sendToTab({ action: 'clear' });
  publish();
  return { ok: status !== 'error' };
}

async function prepareInTab(tabId, frameId, mode) {
  const target = { tabId };
  if (frameId) target.frameIds = [frameId];
  await chrome.scripting.executeScript({ target, files: ['js/chunker.js', 'content/tts-page.js'] });
  const [res] = await chrome.scripting.executeScript({ target, func: (m) => globalThis.__egTts.prepare(m), args: [mode] });
  return res?.result || { ok: false, reason: 'no-text' };
}

/** Read the selection or the page of a tab. mode: 'selection' | 'page' | 'auto' (selection if any, else page). */
async function startReading(tabId, mode = 'auto', frameId = 0) {
  stop();
  let res;
  try {
    res = await prepareInTab(tabId, frameId, mode);
  } catch (err) {
    return { ok: false, reason: 'blocked', error: String(err?.message || err) };
  }
  if (!res.ok) return res;
  state = { status: 'speaking', tabId, frameId, chunks: res.chunks, index: 0, charIndex: 0, source: res.source, error: '' };
  speakChunk(0, 0);
  return { ok: true, source: res.source, count: res.chunks.length };
}

/** Speak plain text without page highlighting (fallback for pages Chrome does not let us script). */
function startText(text, source = 'selection') {
  stop();
  const chunks = self.EGTtsChunker.split(text).map((c) => c.text);
  if (!chunks.length) return { ok: false, reason: 'no-text' };
  state = { status: 'speaking', tabId: null, frameId: 0, chunks, index: 0, charIndex: 0, source, error: '' };
  speakChunk(0, 0);
  return { ok: true, source, count: chunks.length };
}

function pause() {
  if (state.status !== 'speaking') return { ok: false };
  tts().pause();
  state.status = 'paused';
  publish();
  return { ok: true };
}

function resume() {
  if (state.status !== 'paused') return { ok: false };
  if (liveUtterance) {
    tts().resume();
    state.status = 'speaking';
    publish();
  } else {
    // The worker was restarted while paused: speak again from the last word.
    speakChunk(state.index, wordStart(state.chunks[state.index] || '', state.charIndex));
  }
  return { ok: true };
}

function stop() {
  const wasActive = state.status !== 'idle';
  speakSeq++;
  liveUtterance = false;
  tts().stop();
  if (wasActive) sendToTab({ action: 'clear' });
  state.status = 'idle';
  publish();
  return { ok: true };
}

function skip(delta) {
  if (!state.chunks.length) return { ok: false };
  const next = Math.min(state.chunks.length - 1, Math.max(0, state.index + delta));
  speakChunk(next, 0);
  return { ok: true, index: next };
}

const wordStart = (text, index) => { let i = Math.max(0, Math.min(index, text.length)); while (i > 0 && !/\s/.test(text[i - 1])) i--; return i; };

async function applySettings(next) {
  settings = { ...settings, ...next };
  await chrome.storage.local.set({ ttsSettings: settings }).catch(() => {});
  // Apply at once: restart the current sentence from the current word.
  if (state.status === 'speaking') speakChunk(state.index, wordStart(state.chunks[state.index] || '', state.charIndex));
  else if (state.status === 'paused') liveUtterance = false; // resume restarts from the current word with the new settings
  return { ok: true, settings };
}

async function handleCommand(msg) {
  await ready;
  switch (msg.cmd) {
    case 'read': return startReading(msg.tabId, msg.mode, msg.frameId || 0);
    case 'readText': return startText(msg.text);
    case 'pause': return pause();
    case 'resume': return resume();
    case 'stop': return stop();
    case 'replay': if (!state.chunks.length) return { ok: false }; speakChunk(0, 0); return { ok: true };
    case 'next': return skip(1);
    case 'prev': return skip(-1);
    case 'settings': return applySettings(msg.settings || {});
    case 'state': return { ok: true, state: publicState(), settings };
    default: return { ok: false, reason: 'unknown-command' };
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target !== 'egtts-bg') return undefined;
  handleCommand(msg).then(sendResponse, (err) => sendResponse({ ok: false, error: String(err?.message || err) }));
  return true;
});

// ---- right-click menu "Read aloud" on selected text
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'egtts-read', title: 'Read aloud', contexts: ['selection'] });
  });
});

async function handleMenuClick(info, tab) {
  await ready;
  if (info.menuItemId !== 'egtts-read') return { ok: false, reason: 'ignored' };
  if (tab && tab.id >= 0) {
    const res = await startReading(tab.id, 'selection', info.frameId || 0);
    if (res.ok) return res;
  }
  // Built-in PDF viewer, chrome:// pages…: speak the selected text without highlighting.
  return info.selectionText ? startText(info.selectionText) : { ok: false, reason: 'no-selection' };
}
chrome.contextMenus.onClicked.addListener((info, tab) => { handleMenuClick(info, tab); });

// Stop when the tab being read is closed or navigates away.
chrome.tabs.onRemoved.addListener((tabId) => { if (tabId === state.tabId && state.status !== 'idle') stop(); });
chrome.tabs.onUpdated.addListener((tabId, info) => { if (tabId === state.tabId && info.status === 'loading' && state.status !== 'idle') stop(); });

// Exposed for automated tests.
self.ttsCommand = handleCommand;
self.handleMenuClick = handleMenuClick;
self.ttsReady = ready;
