# Editgoo third-party tracker list

Our own curated list, written by Editgoo for this extension (not copied from EasyList, EasyPrivacy, Peter Lowe's list, Disconnect or any other list). It contains 154 domains and 8 address patterns (162 rules in `trackers.json`).

## How the rules work
- Each domain becomes one Chrome declarativeNetRequest rule `||domain^` (the domain and all its subdomains) with `domainType: "thirdParty"`: it only blocks requests that a page makes to that domain from a different site, so the companies' own websites still open.
- Page loads (main_frame) are never blocked.
- Address patterns block only specific tracking files of sites whose other content must keep working (for example the Facebook pixel, not Facebook logins).
- Only domains used for ads or tracking are listed. Content delivery networks and first-party content hosts (googleapis.com, gstatic.com, cloudfront.net, akamai, jsdelivr …) are deliberately not listed, and neither are tag managers, consent tools or video players whose blocking breaks sites.

## Licence
Copyright (c) 2026 Editgoo. The list may be used, copied and changed under the MIT License (same terms as below).

Permission is hereby granted, free of charge, to any person obtaining a copy of this list and associated files, to deal in them without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies, subject to the condition that this copyright notice is included. THE LIST IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.

## Categories

### Analytics and cross-site tracking (70)
`google-analytics.com`, `analytics.google.com`, `app-measurement.com`, `scorecardresearch.com`, `quantserve.com`, `quantcount.com`, `imrworldwide.com`, `nmrodam.com`, `dotmetrics.net`, `effectivemeasure.net`, `chartbeat.com`, `chartbeat.net`, `parsely.com`, `mixpanel.com`, `mxpnl.com`, `segment.io`, `cdn.segment.com`, `api.amplitude.com`, `api2.amplitude.com`, `cdn.amplitude.com`, `heapanalytics.com`, `kissmetrics.com`, `woopra.com`, `statcounter.com`, `histats.com`, `getclicky.com`, `gemius.pl`, `ioam.de`, `tns-cs.net`, `xiti.com`, `ati-host.net`, `nr-data.net`, `js-agent.newrelic.com`, `hs-analytics.net`, `munchkin.marketo.net`, `trackcmp.net`, `amung.us`, `sitemeter.com`, `extreme-dm.com`, `alexametrics.com`, `webtrendslive.com`, `coremetrics.com`, `omniture.com`, `omtrdc.net`, `2o7.net`, `sitestat.com`, `voicefive.com`, `analytics.yahoo.com`, `stats.wp.com`, `pixel.wp.com`, `tynt.com`, `addthis.com`, `addthisedge.com`, `jwpltx.com`, `clarity.ms`, `bat.bing.com`, `mc.yandex.ru`, `mc.yandex.com`, `top-fwz1.mail.ru`, `top.mail.ru`, `counter.yadro.ru`, `tns-counter.ru`, `hm.baidu.com`, `cnzz.com`, `mmstat.com`, `miaozhen.com`, `gridsumdissector.com`, `irs01.com`, `51.la`, `wrating.com`

### Data brokers, audience targeting and ID syncing (35)
`krxd.net`, `bluekai.com`, `bkrtx.com`, `crwdcntrl.net`, `rlcdn.com`, `pippio.com`, `tapad.com`, `liadm.com`, `id5-sync.com`, `ad.gt`, `ml314.com`, `onaudience.com`, `nuggad.net`, `emetriq.de`, `xplosion.de`, `demdex.net`, `exelator.com`, `eyeota.net`, `agkn.com`, `adsymptotic.com`, `zeotap.com`, `semasio.net`, `visualdna.com`, `mediarithmics.com`, `permutive.com`, `permutive.app`, `nexac.com`, `owneriq.net`, `myvisualiq.net`, `c3tag.com`, `sociomantic.com`, `intentiq.com`, `uidapi.com`, `adentifi.com`, `adrta.com`

### Ad verification and ad measurement (7)
`moatads.com`, `moatpixel.com`, `doubleverify.com`, `dvtps.com`, `adsafeprotected.com`, `iasds01.com`, `adlooxtracking.com`

### Session recording and heatmaps (14)
`hotjar.com`, `hotjar.io`, `mouseflow.com`, `fullstory.com`, `crazyegg.com`, `luckyorange.com`, `luckyorange.net`, `inspectlet.com`, `smartlook.com`, `contentsquare.net`, `clicktale.net`, `quantummetric.com`, `decibelinsight.net`, `sessioncam.com`

### Social and advertising pixels (18)
`ads-twitter.com`, `analytics.twitter.com`, `snap.licdn.com`, `px.ads.linkedin.com`, `ct.pinterest.com`, `trk.pinterest.com`, `analytics.tiktok.com`, `analytics-sg.tiktok.com`, `tr.snapchat.com`, `alb.reddit.com`, `||connect.facebook.net/*/fbevents.js`, `||connect.facebook.net/signals/`, `||facebook.com/tr?`, `||facebook.com/tr/`, `||t.co/i/adsct`, `||s.pinimg.com/ct/`, `||sc-static.net/scevent.min.js`, `||redditstatic.com/ads/`

### Affiliate tracking pixels and link rewriters (18)
`assoc-amazon.com`, `assoc-amazon.co.uk`, `assoc-amazon.de`, `assoc-amazon.fr`, `assoc-amazon.jp`, `assoc-amazon.ca`, `dwin1.com`, `awin1.com`, `shareasale-analytics.com`, `tradedoubler.com`, `linksynergy.com`, `skimresources.com`, `viglink.com`, `impactradius-event.com`, `tradetracker.net`, `emjcd.com`, `effiliation.com`, `netaffiliation.com`
