/**
 * PIKU Cozy WebAudio Sound Effects Engine
 * Lightweight, zero-dependency procedural kalimba/marimba/music-box SFX.
 * Respects user mute preference in localStorage and never fails if AudioContext is suspended.
 */

const SFX_STORAGE_KEY = 'piku_sfx_enabled_v1';

let audioCtx: AudioContext | null = null;
let sfxEnabled = (() => {
  try {
    const saved = localStorage.getItem(SFX_STORAGE_KEY);
    return saved === null ? true : saved === 'true';
  } catch {
    return true;
  }
})();

function getCtx(): AudioContext | null {
  if (!sfxEnabled || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSfxEnabled(): boolean {
  return sfxEnabled;
}

export function setSfxEnabled(enabled: boolean): void {
  sfxEnabled = enabled;
  try {
    localStorage.setItem(SFX_STORAGE_KEY, String(enabled));
  } catch {
    // ignore storage errors
  }
}

function playTone(
  freq: number,
  duration = 0.16,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delay = 0,
  freqEnd?: number,
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const pikuSfx = {
  /** Soft warm marimba tap for UI & object clicks */
  tap() {
    playTone(520, 0.09, 'triangle', 0.06, 0, 620);
  },

  /** Warm affectionate heart chime when petting/waving to companion */
  petHeart() {
    playTone(587.3, 0.14, 'sine', 0.075, 0);
    playTone(784.0, 0.18, 'sine', 0.075, 0.07);
    playTone(1046.5, 0.24, 'triangle', 0.055, 0.14);
  },

  /** Sparkling pentatonic arpeggio for 3D item pickups & shop buys */
  sparkle() {
    playTone(659.25, 0.13, 'triangle', 0.065, 0);
    playTone(783.99, 0.13, 'triangle', 0.065, 0.055);
    playTone(987.77, 0.15, 'triangle', 0.065, 0.11);
    playTone(1318.5, 0.26, 'sine', 0.07, 0.165);
  },

  /** Playful boing when tossing or kicking the 3D bouncy ball */
  ballToss() {
    playTone(260, 0.18, 'sine', 0.08, 0, 560);
    playTone(520, 0.11, 'triangle', 0.045, 0.06, 680);
  },

  /** Soft rubber floor bounce tap */
  ballBounce(strength = 1) {
    const s = Math.max(0.25, Math.min(1, strength));
    playTone(190 + 90 * s, 0.08, 'sine', 0.055 * s, 0, 120);
  },

  /** Cozy brass lamp switch click */
  lampToggle(on: boolean) {
    playTone(on ? 680 : 420, 0.08, 'triangle', 0.06, 0, on ? 880 : 310);
  },

  /** Gentle sleepy lullaby chord */
  lullaby() {
    playTone(392.0, 0.34, 'sine', 0.055, 0);
    playTone(493.88, 0.36, 'sine', 0.05, 0.11);
    playTone(587.33, 0.44, 'sine', 0.05, 0.22);
  },

  /** Gentle happy munch */
  snack() {
    playTone(440, 0.09, 'triangle', 0.06, 0, 520);
    playTone(523.25, 0.11, 'triangle', 0.06, 0.09, 640);
  },

  /** Soft step puff */
  footstep() {
    playTone(145 + Math.random() * 25, 0.045, 'sine', 0.018, 0, 95);
  },
};
