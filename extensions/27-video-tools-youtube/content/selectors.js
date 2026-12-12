/* Editgoo Video Tools – every YouTube selector in ONE place. YouTube changes its markup from time to time: when a
   feature stops working, update this list. Used only to style/hide page parts and to find the video player. */
self.EGYT = {
  video: ['#movie_player video.html5-main-video', '#movie_player video', 'video.html5-main-video', 'video'],
  player: ['#movie_player', '.html5-video-player'],
  watchFlexy: 'ytd-watch-flexy',
  sizeButton: '.ytp-size-button',
  hide: {
    comments: ['#comments', 'ytd-comments#comments', 'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-comments-section"]'],
    shorts: [
      'ytd-reel-shelf-renderer', 'ytd-rich-shelf-renderer[is-shorts]',
      'ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts])',
      'ytd-rich-item-renderer:has(a[href^="/shorts"])', 'ytd-video-renderer:has(a[href^="/shorts"])',
      'ytd-grid-video-renderer:has(a[href^="/shorts"])', 'ytd-compact-video-renderer:has(a[href^="/shorts"])',
      'ytd-guide-entry-renderer:has(a[title="Shorts"])', 'ytd-mini-guide-entry-renderer:has(a[title="Shorts"])',
      'ytd-mini-guide-entry-renderer[aria-label="Shorts"]', 'yt-tab-shape[tab-title="Shorts"]',
      'ytm-shorts-lockup-view-model', 'ytm-shorts-lockup-view-model-v2', 'grid-shelf-view-model:has(ytm-shorts-lockup-view-model)',
    ],
    related: ['#related', 'ytd-watch-next-secondary-results-renderer', '.ytp-endscreen-content', '.ytp-ce-element', '.videowall-endscreen'],
    home: ['ytd-browse[page-subtype="home"] ytd-rich-grid-renderer'],
  },
};
