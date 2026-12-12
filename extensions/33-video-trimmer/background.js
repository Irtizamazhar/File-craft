/* Editgoo Video Trimmer: the toolbar button opens the trimmer page in a new tab. */
const openTrimmer = () => chrome.tabs.create({ url: chrome.runtime.getURL('pages/trimmer.html') });
chrome.action.onClicked.addListener(() => { openTrimmer(); });
self.openTrimmer = openTrimmer;
