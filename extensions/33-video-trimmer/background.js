/* Editgoo Video Trimmer: the toolbar button opens the trimmer page in a new tab. */
importScripts('ui/account.js'); // first: it guards the listeners added below
const openTrimmer = () => chrome.tabs.create({ url: chrome.runtime.getURL('pages/trimmer.html') });
chrome.action.onClicked.addListener(() => { openTrimmer(); });
self.openTrimmer = openTrimmer;
