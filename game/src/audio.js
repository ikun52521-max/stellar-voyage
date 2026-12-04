// Tiny synthesized sound effects (WebAudio, no audio files): a soft blip for
// pickups, a two-note chime for a completed survey, a low sweep for warps and
// a dull thud for impacts. Silent until the player first interacts.
let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const c = ensureContext();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    osc.connect(g).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch {
    // Audio is decoration; never break the game.
  }
}

export const sfx = {
  pickup() {
    tone(880, 0.12, 'sine', 0.12, 1320);
  },
  survey() {
    tone(523, 0.14, 'triangle', 0.14);
    setTimeout(() => tone(784, 0.22, 'triangle', 0.14), 120);
  },
  warp() {
    tone(180, 0.5, 'sawtooth', 0.08, 720);
  },
  thud() {
    tone(90, 0.18, 'square', 0.12, 55);
  },
  click() {
    tone(660, 0.06, 'sine', 0.08);
  },
  dock() {
    tone(392, 0.12, 'sine', 0.1, 523);
  },
};
