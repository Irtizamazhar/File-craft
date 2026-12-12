/* Editgoo Volume Booster: the Web Audio chain that changes a tab's volume (0–600%).
   Classic script: defines self.BoostChain. Used by the offscreen document (live audio) and by the tests
   (OfflineAudioContext), so the maths that is tested is the maths that runs.

   input → GainNode ─────────────────────────────→ output            (limiter off: gain = volume)
   input → GainNode (volume / HEADROOM) → WaveShaper → output        (limiter on)
   The WaveShaper curve is exactly linear for levels up to KNEE (0.8 of full scale), so the volume is multiplied
   exactly (0.1 × 600% = 0.6); louder peaks are bent smoothly towards 1.0 instead of clipping harshly.
   (A DynamicsCompressorNode was not used: it adds automatic make-up gain and changes levels below its threshold.) */
(() => {
  'use strict';

  const MAX_GAIN = 6;    // 600%
  const HEADROOM = 8;    // the shaper's input range [-1, 1] covers signal levels up to ±8
  const KNEE = 0.8;      // linear up to this level
  const CURVE_POINTS = 16385;

  /** Soft limiter transfer function: identity up to KNEE, then a tanh bend towards ±1. */
  function softLimit(y) {
    const a = Math.abs(y);
    if (a <= KNEE) return y;
    return Math.sign(y) * (KNEE + (1 - KNEE) * Math.tanh((a - KNEE) / (1 - KNEE)));
  }

  let curveCache = null;
  function curve() {
    if (curveCache) return curveCache;
    const c = new Float32Array(CURVE_POINTS);
    for (let i = 0; i < CURVE_POINTS; i++) {
      const x = (i * 2) / (CURVE_POINTS - 1) - 1; // shaper input in [-1, 1]
      c[i] = softLimit(x * HEADROOM);
    }
    curveCache = c;
    return c;
  }

  const clampGain = (g) => Math.min(MAX_GAIN, Math.max(0, Number(g) || 0));

  /** Creates the chain in an AudioContext. Connect a source to .input and .output to a destination. */
  function createBooster(ctx, { gain = 1, limiter = true } = {}) {
    const input = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    shaper.curve = curve();
    shaper.oversample = 'none';
    const output = ctx.createGain(); // unity
    const state = { gain: clampGain(gain), limiter: !!limiter };

    const target = () => (state.limiter ? state.gain / HEADROOM : state.gain);
    function wire() {
      input.disconnect();
      shaper.disconnect();
      if (state.limiter) {
        input.connect(shaper);
        shaper.connect(output);
      } else {
        input.connect(output);
      }
      input.gain.value = target();
    }
    wire();

    return {
      input,
      output,
      get gain() { return state.gain; },
      get limiter() { return state.limiter; },
      /** smooth: glide over ~20 ms to avoid clicks while dragging the slider. */
      setGain(g, smooth = false) {
        state.gain = clampGain(g);
        if (smooth && ctx.state === 'running') input.gain.setTargetAtTime(target(), ctx.currentTime, 0.02);
        else input.gain.value = target();
      },
      setLimiter(on) {
        state.limiter = !!on;
        wire();
      },
      disconnect() {
        input.disconnect();
        shaper.disconnect();
        output.disconnect();
      },
    };
  }

  const api = { MAX_GAIN, HEADROOM, KNEE, softLimit, curve, clampGain, createBooster };
  (typeof self !== 'undefined' ? self : globalThis).BoostChain = api;
})();
