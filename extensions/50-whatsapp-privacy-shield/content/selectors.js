/* Editgoo WhatsApp Privacy Shield – the ONE list of WhatsApp Web selectors, per category, with fallbacks.
   WhatsApp Web changes its markup from time to time: update this list when a category stops blurring.
   These selectors are only used for CSS blur rules and for finding the element under the pointer when you click to
   reveal. The extension never reads text, names or media from the page. */
self.EG_WPS_SELECTORS = {
  // Message bubbles and their text in the open chat.
  messages: [
    '#main .message-in', '#main .message-out', '#main [data-pre-plain-text]',
    '#main [role="row"] .copyable-text', '#main [role="row"] span.selectable-text',
  ],
  // Contact and group names in the chat list and in the chat header.
  names: [
    '#pane-side span[title]', '#main header span[title]', '#main header [dir="auto"]',
    '[data-testid="cell-frame-title"]', '[data-testid="conversation-info-header-chat-title"]',
  ],
  // Profile pictures (chat list, chat header, group members).
  avatars: [
    '#pane-side img', '#main header img', 'img[src*="pps.whatsapp.net"]',
    '[data-icon="default-user"]', '[data-icon="default-group"]',
  ],
  // Photos, videos, stickers, GIFs and link previews inside the open chat.
  media: [
    '#main [role="row"] img', '#main video', '#main canvas', '#main [role="row"] [style*="background-image"]',
    '#main [data-testid="link-preview"]', '#main [data-testid*="media"]',
  ],
  // Last-message previews under each chat in the chat list.
  previews: [
    '#pane-side [data-testid="last-msg-status"]', '#pane-side [data-testid="cell-frame-secondary"]',
    '#pane-side [role="gridcell"] span[dir="ltr"]', '#pane-side [role="listitem"] span[dir="ltr"]',
    '#pane-side [role="row"] span[dir="ltr"]', '#pane-side span.selectable-text',
  ],
};
