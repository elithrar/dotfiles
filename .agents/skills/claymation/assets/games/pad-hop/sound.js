// Pad Hop's soft clay sounds, made with the Web Audio API so the game needs no audio files: a damped
// sine sweep for a hop's plop, filtered noise for a splash. Browsers refuse to start audio before the
// player has pressed a key or tapped, so nothing is created until unlock() is called from such a
// gesture in index.html (and every sound is a no-op until then). The mute choice is kept in storage
// under MUTE_KEY; storage and the context factory can be passed in, which keeps this testable in node.

export const MUTE_KEY = 'pad-hop-muted';

const readMuted = (storage) => {
  try { return storage?.getItem(MUTE_KEY) === '1'; } catch { return false; }
};

const writeMuted = (storage, muted) => {
  try { storage?.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* private mode, a full quota: the choice just does not stick */ }
};

const defaultStorage = () => {
  try { return globalThis.localStorage ?? null; } catch { return null; }
};

const defaultContext = () => {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  return Ctor ? new Ctor() : null;
};

export function createClaySounds({ createContext = defaultContext, storage = defaultStorage() } = {}) {
  let ctx = null, master = null, noiseBuffer = null;
  let muted = readMuted(storage);

  const ensure = () => {
    if (ctx) return ctx;
    try { ctx = createContext() || null; } catch { ctx = null; }
    if (!ctx) return null;
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    return ctx;
  };

  // Call from a key press or a tap: create the context (once) and resume it if the browser left it suspended.
  const unlock = () => {
    const c = ensure();
    if (!c) return false;
    if ((c.state === 'suspended' || c.state === 'interrupted') && c.resume) {
      try { c.resume()?.catch?.(() => {}); } catch { /* it may still start on the next gesture */ }
    }
    return true;
  };

  const tone = ({ from, to, dur, vol, at = 0 }) => {
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  };

  const noise = ({ dur, vol, from, to, type = 'lowpass', at = 0 }) => {
    if (!noiseBuffer) {
      noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.5), ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t0 = ctx.currentTime + at;
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = noiseBuffer;
    filter.type = type;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  };

  const playable = () => !muted && !!ctx && ctx.state !== 'closed';

  return {
    get muted() { return muted; },
    get unlocked() { return !!ctx; },
    unlock,
    // Flip and remember the choice. Creating the context is left to the caller: muting needs no gesture.
    toggle() { muted = !muted; writeMuted(storage, muted); return muted; },
    plop() {
      if (!playable()) return false;
      tone({ from: 360 + Math.random() * 50, to: 140, dur: 0.13, vol: 0.18 });
      return true;
    },
    splash() {
      if (!playable()) return false;
      noise({ dur: 0.32, vol: 0.22, from: 1400, to: 350, type: 'bandpass' });
      tone({ from: 280, to: 80, dur: 0.25, vol: 0.12 });
      return true;
    },
    thud() {
      if (!playable()) return false;
      noise({ dur: 0.12, vol: 0.14, from: 600, to: 200 });
      tone({ from: 150, to: 60, dur: 0.15, vol: 0.15 });
      return true;
    },
  };
}
