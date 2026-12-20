/* Sticky Notes service worker. When you turn on "show notes automatically" for a site (or all sites), the page
   script is registered for exactly the sites you allowed; it is removed again when you turn it off. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/site-access.js');

self.syncContentScripts = SiteAccess.keepInSync([{ id: 'sticky-notes', js: ['content/notes.js'], runAt: 'document_idle' }]);
