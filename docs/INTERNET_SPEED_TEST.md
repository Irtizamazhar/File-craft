# Editgoo Internet Speed Test reliability

## 2026-11-28: Cloudflare throughput, closest-server ping, fixed M-Lab backup

**Why.** Tests intermittently failed, read low, or showed a ping far above Speedtest by Ookla. Measured from a Nayatel connection in Islamabad:
- **Locate order.** M-Lab Locate returned four ISP-hosted "autojoin" servers, with Srinagar (India) first. Srinagar answered in 630–810 ms, while Lahore answered in about 20 ms. The worker used only the first upload endpoint and at most two download endpoints.
- **Download watchdog.** The NDT7 download watchdog fired 11.5 s after open. Real servers closed at about 11.6–11.8 s, so a full 10 s transfer was discarded as "timed out".
- **Upload server samples.** The Lahore server sends upload progress only in `TCPInfo.BytesReceived`/`ElapsedTime`, without `AppInfo`. Its abnormal close at the natural 10 s end was therefore reported as "interrupted".
- **Cloudflare routing.** `speed.cloudflare.com` was served from Islamabad (ISB, about 5 ms TCP RTT) at one time and from Palermo (PMO, about 125 ms) an hour later, according to the `cf-ray` suffix and `cfL4` RTT. A Cloudflare-only ping therefore swung between 7 and 126 ms.
- **Comparison.** Speedtest by Ookla to Nayatel's own Islamabad server read 20.56 Mbps down, 20.67 Mbps up and 10 ms ping.

**What changed.**
- **Throughput on Cloudflare.** [lib/speed-test/cloudflare.ts](../lib/speed-test/cloudflare.ts) runs throughput for both directions on Cloudflare, which has the capacity to measure consistently. The endpoints send `Access-Control-Allow-Origin: *` and `Timing-Allow-Origin: *`. The code is written in-house and adds no dependency. Results are not posted to Cloudflare.
  - Each direction runs 6 parallel connections for 10 s.
  - Download connections loop 25 MB requests and count streamed bytes.
  - Upload connections loop POSTs sized to complete in about 0.75 s each (64 KB to 16 MB). Bytes count when Cloudflare responds.
  - Cumulative bytes are sampled every 100 ms and split into 20 time slices. The slowest 30% and fastest 10% of slices are dropped, and the rest are averaged. This is the method Ookla has described.
  - A direction with no data after 4 s, or with one failure per connection before any data, falls back to M-Lab.
- **Ping and jitter from the closest server.** [ndt.worker.ts](../lib/speed-test/ndt.worker.ts) does two things in parallel before throughput:
  - It measures Cloudflare latency with up to 20 zero-byte requests. Ping is the median `cfL4` TCP RTT, falling back to request latency less `cfSpeed*`/`cfReqDur` server time.
  - It ranks the M-Lab Locate servers by HTTPS round trip, using 4 `no-cors` requests per host, with the first one excluded as connection setup. The closest host gets 12 more.

  The lower of the two pings is reported. Jitter is the mean absolute change between consecutive round trips to that server.
- **M-Lab backup fixes.**
  - Endpoints are ordered by measured round trip, and hosts that do not answer are dropped.
  - Upload tries a second endpoint after a socket error.
  - A download that ran at least 8 s keeps its result when the close is late or abnormal.
  - An upload that ran at least 9 s with server-confirmed bytes keeps its result. Server bytes come from `AppInfo` or, failing that, `TCPInfo.BytesReceived`.
  - An M-Lab download reports its own minimum TCP RTT as ping.
- **UI.** Jitter is shown when measured. The share text reads "Ping: x ms". The consent text, FAQ and privacy policy say that the browser contacts both Cloudflare and M-Lab, and that M-Lab publishes any test it runs.

**Verification (2026-11-28).**
- **PASSED** TypeScript, ESLint and 68 unit tests, including slice trimming and the Server-Timing parsers.
- **PASSED** 64 Playwright cases on desktop and mobile Chromium (system Chrome) against the production build. New cases cover:
  - closest-server ping
  - Cloudflare plus M-Lab upload fallback
  - a late download close
  - an abrupt upload end after 9.7 s
  - TCPInfo-only upload samples
- **LIVE TEST — PASSED.**
  - Forced Lahore M-Lab run: 17.29 down, 19.71 up, 16.1 ms ping. The upload had failed before the TCPInfo fix.
  - Final design, two runs (the reference is the Ookla row):

  | Run | Download | Upload | Ping | Jitter | Ping from |
  |---|---|---|---|---|---|
  | Ookla (Nayatel server) | 20.56 | 20.67 | 10 | – | in-ISP server |
  | 1 | 21.55 | 17.32 | 19.1 | 7.3 | M-Lab Lahore |
  | 2 | 20.13 | 20.58 | 6.8 | 2.0 | Cloudflare |

  - When Cloudflare serves from Europe, throughput can read about 10–15% under an in-ISP Speedtest server, because the traffic crosses international links. No free provider places a server inside each ISP.
  - When Locate returned a Faisalabad server instead of Lahore, that server measured upload at 2.39 Mbps. This is why throughput stays on Cloudflare.

## Findings

- Download previously selected only the first Locate result. A rejected upgrade left no alternate even when Locate returned another usable endpoint. The installed NDT7 0.1.5 download worker counts text frames in its client byte total, emits samples only when a message arrives after the sampling interval, and does not capture final counters or distinguish close codes. Local TLS fixtures reproduced opening rejection, a transfer that ends before the first sample, control-only traffic and an abnormal close after a valid sample.
- Upload previously required AppInfo in the last server message. The SDK can report a later message without AppInfo even after valid server measurements or client transfers. The worker retains the most recent valid server and browser samples and prefers server-received throughput. The fallback uses SDK payload bytes queued minus bytes still buffered and is labeled browser-measured. The close adapter corrects a separate problem in the installed SDK, which reports a generic completion message on an abnormal close.
- The two live observations establish that each direction had reported a result on a separate run. The legacy opening error does not identify whether a server, access token, TLS handshake or network caused that session to fail. No live request diagnostics were available.

## Changes

The browser worker consumes direction-specific Locate URLs and preserves their access tokens. It can try one alternate download endpoint after a failed opening handshake. Once a download opens, it measures binary payload bytes only, publishes real samples and calculates a final result on clean close. Download proceeds to upload even if discovery supplied no usable download endpoint or the download timed out. The existing SDK still handles upload pacing and consent. Server AppInfo elapsed time is in microseconds, SDK upload client elapsed time is in seconds, and native download timestamps are converted from milliseconds. All displayed throughput is in Mbps.

A run completes only with two validated measurements. Interrupted directions show N/A with phase-specific feedback, while successful measurements remain available for sharing. The gauge identifies the measured direction and uses indeterminate progress until data arrives. Ping is sourced from the download server's minimum TCP RTT and jitter remains N/A. Development diagnostics report sanitized stage, sample, outcome, timeout and SDK status fields.

A short consent notice appears next to Start Test and Test Again. Its link opens the Privacy Policy section covering NDT7, browser initiation, bandwidth, public IP collection, publication and retention. No provider request is made before the user starts a test. [NDT7 protocol](https://github.com/m-lab/ndt-server/blob/main/spec/ndt7-protocol.md) · [M-Lab JavaScript client](https://github.com/m-lab/ndt7-js) · [Locate v2](https://www.measurementlab.net/develop/locate-v2/) · [M-Lab Privacy Policy](https://www.measurementlab.net/privacy/)

## Verification

- **PASSED** TypeScript, ESLint, 64 unit tests and production build.
- **PASSED** 57 distinct Playwright cases across desktop Chromium, mobile Chromium and WebKit over multiple runs. Tests use the production standalone build with local TLS WebSockets and intercepted Locate responses. Chromium passed the full-duration test with the unmodified SDK and server-side backpressure. The fixture verified positive browser-to-server binary bytes. WebKit passed with a shorter SDK send loop and smaller chunks, which the fault scenarios also use to bound loopback traffic.
- **FAILED** The separate full-duration WebKit loopback attempt exhausted the automation worker's heap. A rerun with server backpressure reached the upload watchdog. WebKit's bounded fixture passed. Full-duration WebKit reliability remains unverified.
- **PASSED** Keyboard consent, no automatic provider request, privacy anchor, direction labels, indeterminate progress, partial sharing, automated accessibility and no horizontal overflow at 320, 375, 390, 430, 768, 1024 and 1440 px. Desktop and mobile captures were visually reviewed.
- **PASSED** Four Chromium regression checks cover actual Merge PDF and Resize Image outputs, Typing Speed Test discovery and signup validation.
- **LIVE NDT7 TEST — NOT TESTED.** Explicit consent for a live bandwidth test was unavailable. A single authorized test must still confirm two positive results and the completed state against the real service.

[Desktop capture](../artifacts/speed-test-reliability/idle-1440.png) · [Mobile capture](../artifacts/speed-test-reliability/idle-390.png)

## Files and manual Git commands

The paths in the staging command list the complete change set. Run these commands manually from the repository root on the intended main checkout when ready to publish.

```powershell
git status --short --branch
git add -- ':(literal)app/[section]/page.tsx' app/internet-speed-test/InternetSpeedTest.tsx app/internet-speed-test/speed-test.css docs/INTERNET_SPEED_TEST.md lib/site-pages.ts lib/speed-test/measurement.ts lib/speed-test/ndt.worker.ts lib/speed-test/upload-socket.worker.js tests/browser/internet-speed-test.spec.ts tests/internet-speed-test.test.mjs types/ndt7.d.ts
git diff --cached --check
git diff --cached --stat
git diff --cached
git commit -m "Fix incomplete Editgoo internet speed measurements"
git push origin main
```
