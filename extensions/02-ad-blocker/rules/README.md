# Editgoo ad, pop-up and tracker list

Our own curated list, written by Editgoo for this extension (not copied from EasyList, EasyPrivacy, Peter Lowe's list, Disconnect or any other list). It contains 456 domains and 8 address patterns (474 rules in `ads.json`).

## How the rules work
- Each domain becomes one Chrome declarativeNetRequest rule `||domain^` (the domain and all its subdomains) with `domainType: "thirdParty"`: it only blocks requests that a page makes to that domain from a different site, so the companies' own websites still open.
- Page loads (main_frame) are never blocked, except pop-under tabs from these serving domains of pop-under networks (they have no website of their own): `onclickads.net`, `onclkds.com`, `oclasrv.com`, `propellerclick.com`, `exosrv.com`, `realsrv.com`, `magsrv.com`, `exdynsrv.com`, `tsyndicate.com`, `trafficjunky.net`.
- Address patterns block only specific tracking files of sites whose other content must keep working (for example the Facebook pixel, not Facebook logins).
- Only domains used for ads or tracking are listed. Content delivery networks and first-party content hosts (googleapis.com, gstatic.com, cloudfront.net, akamai, jsdelivr …) are deliberately not listed, and neither are tag managers, consent tools or video players whose blocking breaks sites.

## Licence
Copyright (c) 2026 Editgoo. The list may be used, copied and changed under the MIT License (same terms as below).

Permission is hereby granted, free of charge, to any person obtaining a copy of this list and associated files, to deal in them without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies, subject to the condition that this copyright notice is included. THE LIST IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.

## Categories

### Google ad serving (62)
`doubleclick.net`, `googlesyndication.com`, `googleadservices.com`, `googletagservices.com`, `2mdn.net`, `admob.com`, `adsensecustomsearchads.com`, `invitemedia.com`, `admeld.com`, `adservice.google.com`, `adservice.google.ca`, `adservice.google.co.uk`, `adservice.google.com.au`, `adservice.google.co.in`, `adservice.google.de`, `adservice.google.fr`, `adservice.google.es`, `adservice.google.it`, `adservice.google.nl`, `adservice.google.pl`, `adservice.google.com.br`, `adservice.google.co.jp`, `adservice.google.ru`, `adservice.google.com.mx`, `adservice.google.com.tr`, `adservice.google.co.za`, `adservice.google.se`, `adservice.google.ch`, `adservice.google.at`, `adservice.google.be`, `adservice.google.dk`, `adservice.google.no`, `adservice.google.fi`, `adservice.google.ie`, `adservice.google.pt`, `adservice.google.com.ar`, `adservice.google.cl`, `adservice.google.com.co`, `adservice.google.com.pk`, `adservice.google.co.id`, `adservice.google.com.sg`, `adservice.google.co.nz`, `adservice.google.com.ph`, `adservice.google.com.vn`, `adservice.google.co.th`, `adservice.google.com.my`, `adservice.google.com.sa`, `adservice.google.ae`, `adservice.google.com.eg`, `adservice.google.gr`, `adservice.google.hu`, `adservice.google.cz`, `adservice.google.ro`, `adservice.google.sk`, `adservice.google.bg`, `adservice.google.co.il`, `adservice.google.com.ua`, `adservice.google.com.tw`, `adservice.google.com.hk`, `adservice.google.co.kr`, `adservice.google.com.ng`, `adservice.google.com.bd`

### Ad exchanges, ad servers and ad networks (134)
`amazon-adsystem.com`, `adnxs.com`, `adnxs-simple.com`, `pubmatic.com`, `rubiconproject.com`, `openx.net`, `servedbyopenx.com`, `casalemedia.com`, `indexww.com`, `contextweb.com`, `sharethrough.com`, `triplelift.com`, `3lift.com`, `33across.com`, `smartadserver.com`, `sascdn.com`, `yieldmo.com`, `gumgum.com`, `media.net`, `bidswitch.net`, `iponweb.net`, `adform.net`, `adformdsp.net`, `adition.com`, `360yield.com`, `lijit.com`, `sovrn.com`, `sonobi.com`, `1rx.io`, `rhythmone.com`, `unrulymedia.com`, `kargo.com`, `districtm.io`, `adkernel.com`, `emxdgt.com`, `yieldlab.net`, `yieldlove-ad-serving.net`, `criteo.com`, `criteo.net`, `adsrvr.org`, `mathtag.com`, `rfihub.com`, `rfihub.net`, `serving-sys.com`, `sizmek.com`, `eyeblaster.com`, `flashtalking.com`, `dotomi.com`, `mediaplex.com`, `conversantmedia.com`, `tribalfusion.com`, `exponential.com`, `udmserve.net`, `bttrack.com`, `infolinks.com`, `intellitxt.com`, `kontera.com`, `clicksor.com`, `bidvertiser.com`, `chitika.net`, `chitika.com`, `buysellads.com`, `buysellads.net`, `carbonads.com`, `carbonads.net`, `adthrive.com`, `scripts.mediavine.com`, `advertising.com`, `adtechus.com`, `adtech.de`, `yieldmanager.com`, `yieldmanager.net`, `atwola.com`, `adsonar.com`, `adbureau.net`, `ads.yahoo.com`, `gemini.yahoo.com`, `zedo.com`, `undertone.com`, `adbrite.com`, `valueclick.com`, `valueclickmedia.com`, `fastclick.net`, `atdmt.com`, `creativecdn.com`, `adroll.com`, `perfectaudience.com`, `steelhousemedia.com`, `ipredictive.com`, `adgrx.com`, `adhese.com`, `justpremium.com`, `adzerk.net`, `servedbyadbutler.com`, `eyereturn.com`, `amobee.com`, `turn.com`, `sitescout.com`, `simpli.fi`, `w55c.net`, `mookie1.com`, `xaxis.com`, `everesttech.net`, `deepintent.com`, `e-planning.net`, `seedtag.com`, `richaudience.com`, `smilewanted.com`, `onetag-sys.com`, `adyoulike.com`, `connectad.io`, `adtelligent.com`, `vertamedia.com`, `admanmedia.com`, `smartyads.com`, `adpushup.com`, `cpxinteractive.com`, `avocet.io`, `pointroll.com`, `jivox.com`, `ads.celtra.com`, `adspirit.de`, `adscale.de`, `adocean.pl`, `weborama.fr`, `widespace.com`, `adnami.io`, `uimserv.net`, `adup-tech.com`, `adverline.com`, `browsiprod.com`, `yieldbot.com`, `lockerdome.com`, `disqusads.com`

### Sponsored content and native ad widgets (17)
`taboola.com`, `outbrain.com`, `outbrainimg.com`, `zemanta.com`, `revcontent.com`, `content.ad`, `zergnet.com`, `mgid.com`, `marketgid.com`, `adskeeper.co.uk`, `adskeeper.com`, `lentainform.com`, `dianomi.com`, `adblade.com`, `ntv.io`, `plista.com`, `ligatus.com`

### Video ad platforms (19)
`fwmrm.net`, `stickyadstv.com`, `spotxchange.com`, `spotx.tv`, `springserve.com`, `tremorhub.com`, `innovid.com`, `extremereach.io`, `lkqd.net`, `tubemogul.com`, `brightroll.com`, `yume.com`, `adap.tv`, `liverail.com`, `vindicosuite.com`, `tidaltv.com`, `videologygroup.com`, `smartclip.net`, `teads.tv`

### Pop-under, push and aggressive ad networks (37)
`popads.net`, `popcash.net`, `propellerads.com`, `propellerclick.com`, `onclickads.net`, `onclkds.com`, `oclasrv.com`, `adsterra.com`, `exoclick.com`, `exosrv.com`, `realsrv.com`, `magsrv.com`, `exdynsrv.com`, `juicyads.com`, `trafficjunky.net`, `trafficjunky.com`, `trafficstars.com`, `tsyndicate.com`, `hilltopads.net`, `hilltopads.com`, `adcash.com`, `clickadu.com`, `popmyads.com`, `a-ads.com`, `coinzilla.com`, `coinzilla.io`, `bitmedia.io`, `galaksion.com`, `evadav.com`, `plugrush.com`, `ero-advertising.com`, `adnium.com`, `adxpansion.com`, `airpush.com`, `leadbolt.net`, `bounceexchange.com`, `bouncex.net`

### Mobile and in-app ad networks (web endpoints) (10)
`adcolony.com`, `inmobi.com`, `smaato.net`, `mopub.com`, `chartboost.com`, `vungle.com`, `tapjoy.com`, `mobfox.com`, `appnext.com`, `aerserv.com`

### Regional ad networks (Russia, China, Japan) (23)
`adriver.ru`, `adfox.ru`, `an.yandex.ru`, `yabs.yandex.ru`, `yandexadexchange.net`, `ad.mail.ru`, `begun.ru`, `pos.baidu.com`, `cpro.baidu.com`, `tanx.com`, `admaster.com.cn`, `adsame.com`, `allyes.com`, `i-mobile.co.jp`, `adingo.jp`, `microad.jp`, `impact-ad.jp`, `socdm.com`, `ad-stir.com`, `logly.co.jp`, `nend.net`, `amoad.com`, `adlantis.jp`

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
