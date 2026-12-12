'use strict';
/* Editgoo Volume Booster – offscreen document. Holds one captured audio stream per boosted tab and plays it
   through the BoostChain (Chrome mutes a captured tab's own output, so this document plays it instead).
   Messages come from the service worker with target: 'offscreen'. */

let ctx = null;
const graphs = new Map(); // tabId -> { stream, source, booster, inMeter, outMeter, muted }

function audioContext() {
  if (!ctx || ctx.state === 'closed') ctx = new AudioContext({ latencyHint: 'interactive' });
  return ctx;
}

function meter(ac) {
  const an = ac.createAnalyser();
  an.fftSize = 2048;
  return an;
}

/** Peak of the newest 2048 samples (not clamped, so values above 1.0 show real overdrive). */
function peak(an) {
  const buf = new Float32Array(an.fftSize);
  an.getFloatTimeDomainData(buf);
  let p = 0;
  for (const v of buf) p = Math.max(p, Math.abs(v));
  return p;
}

async function start(tabId, streamId, gain, limiter, muted = false) {
  if (graphs.has(tabId)) stop(tabId);
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId } },
    video: false,
  });
  const ac = audioContext();
  if (ac.state === 'suspended') await ac.resume().catch(() => {});
  const source = ac.createMediaStreamSource(stream);
  const booster = BoostChain.createBooster(ac, { gain, limiter });
  const inMeter = meter(ac);
  const outMeter = meter(ac);
  source.connect(booster.input);
  source.connect(inMeter);
  booster.output.connect(outMeter);
  // Mute after the meters, so the level meter still shows what the boost does while the tab is muted.
  const muteNode = ac.createGain();
  muteNode.gain.value = muted ? 0 : 1;
  booster.output.connect(muteNode);
  muteNode.connect(ac.destination);
  graphs.set(tabId, { stream, source, booster, inMeter, outMeter, muteNode, muted });
  // The capture ends when the tab closes or the user stops sharing it from Chrome's indicator.
  for (const track of stream.getAudioTracks()) {
    track.addEventListener('ended', () => {
      if (graphs.get(tabId)?.stream === stream) {
        stop(tabId);
        chrome.runtime.sendMessage({ target: 'background', type: 'ended', tabId }).catch(() => {});
      }
    });
  }
  return report();
}

function stop(tabId) {
  const g = graphs.get(tabId);
  if (!g) return report();
  graphs.delete(tabId);
  g.source.disconnect();
  g.booster.disconnect();
  g.inMeter.disconnect();
  g.outMeter.disconnect();
  g.muteNode.disconnect();
  for (const track of g.stream.getTracks()) track.stop(); // releases the capture (Chrome's sharing indicator goes away)
  if (!graphs.size && ctx) { ctx.close().catch(() => {}); ctx = null; }
  return report();
}

function report() {
  return {
    contextState: ctx ? ctx.state : 'none',
    graphs: [...graphs.entries()].map(([tabId, g]) => ({
      tabId,
      gain: g.booster.gain,
      limiter: g.booster.limiter,
      muted: g.muted,
      live: g.stream.getAudioTracks().some((t) => t.readyState === 'live'),
    })),
  };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.target !== 'offscreen') return false;
  const run = async () => {
    switch (msg.type) {
      case 'start': return start(msg.tabId, msg.streamId, msg.gain, msg.limiter, msg.muted);
      case 'gain': graphs.get(msg.tabId)?.booster.setGain(msg.gain, true); return report();
      case 'limiter': for (const g of graphs.values()) g.booster.setLimiter(msg.limiter); return report();
      case 'mute': {
        const g = graphs.get(msg.tabId);
        if (g) { g.muted = !!msg.muted; g.muteNode.gain.value = g.muted ? 0 : 1; }
        return report();
      }
      case 'levels': {
        const g = graphs.get(msg.tabId);
        return g ? { input: peak(g.inMeter), output: peak(g.outMeter) } : null;
      }
      case 'stop': return stop(msg.tabId);
      case 'report': return report();
      default: throw new Error(`Unknown message ${msg.type}`);
    }
  };
  run().then((result) => sendResponse({ ok: true, result }), (err) => sendResponse({ ok: false, error: String(err?.message || err) }));
  return true;
});
