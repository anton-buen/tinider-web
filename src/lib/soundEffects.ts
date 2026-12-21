// Native Web Audio API tactile sound effects (0 KB external assets, 100% offline-safe)

export const SFX_MUTED_STORAGE_KEY = 'tinider_sfx_muted';

type MuteListener = (muted: boolean) => void;
const listeners = new Set<MuteListener>();

let audioCtx: AudioContext | null = null;
let unlocked = false;

export function isSfxMuted(): boolean {
  try {
    return localStorage.getItem(SFX_MUTED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSfxMuted(muted: boolean): void {
  try {
    localStorage.setItem(SFX_MUTED_STORAGE_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore storage quota/privacy errors
  }
  for (const listener of listeners) {
    listener(muted);
  }
}

export function toggleSfxMuted(): boolean {
  const next = !isSfxMuted();
  setSfxMuted(next);
  if (!next) {
    playTap();
  }
  return next;
}

export function subscribeSfxMuted(listener: MuteListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function installUnlockListeners(): void {
  if (typeof window === 'undefined' || unlocked) return;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'running') {
      unlocked = true;
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

installUnlockListeners();

function hapticTick(ms = 10): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(ms);
    }
  } catch {
    // Ignore unsupported vibration APIs
  }
}

/**
 * Warm, soft 30ms low-pass tactile click for pills, buttons, and keypad taps.
 */
export function playTap(): void {
  if (isSfxMuted()) return;
  hapticTick(8);
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.028);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, now);

    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.032);
  } catch {
    // Safe no-op
  }
}

/**
 * Ultra-subtle 15ms soft tick once per drag when crossing the 100px swipe threshold.
 */
export function playThresholdTick(): void {
  if (isSfxMuted()) return;
  hapticTick(10);
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.015);

    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.018);
  } catch {
    // Safe no-op
  }
}

/**
 * Soft, muted low-wood brush/thud (210Hz -> 105Hz filtered triangle, ~80ms) on left swipe.
 */
export function playPass(): void {
  if (isSfxMuted()) return;
  hapticTick(10);
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(105, now + 0.08);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.082);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.086);
  } catch {
    // Safe no-op
  }
}

/**
 * Crisp, warm upward two-note marimba pluck (C5 -> E5, ~120ms) on right swipe.
 */
export function playCrave(): void {
  if (isSfxMuted()) return;
  hapticTick(12);
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 523.25, offset: 0, dur: 0.075 }, // C5
      { freq: 659.25, offset: 0.052, dur: 0.085 }, // E5
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.offset);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, now + n.offset);

      gain.gain.setValueAtTime(0.001, now + n.offset);
      gain.gain.linearRampToValueAtTime(0.085, now + n.offset + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.offset + n.dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + n.offset);
      osc.stop(now + n.offset + n.dur + 0.01);
    }
  } catch {
    // Safe no-op
  }
}

/**
 * Warm major-9th celebration arpeggio (C5 -> E5 -> G5 -> B5 -> D6, ~450ms) when MatchScreen mounts.
 */
export function playMatch(): void {
  if (isSfxMuted()) return;
  hapticTick(18);
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99, 987.77, 1174.66]; // C5, E5, G5, B5, D6

    freqs.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const dur = 0.24 + idx * 0.03;

      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + dur + 0.015);
    });
  } catch {
    // Safe no-op
  }
}

/**
 * Clean double-tick confirmation on saving a WalkCard.
 */
export function playSave(): void {
  if (isSfxMuted()) return;
  hapticTick(12);
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 783.99, offset: 0 }, // G5
      { freq: 1046.5, offset: 0.065 }, // C6
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.offset);

      gain.gain.setValueAtTime(0.001, now + n.offset);
      gain.gain.linearRampToValueAtTime(0.07, now + n.offset + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.offset + 0.065);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + n.offset);
      osc.stop(now + n.offset + 0.07);
    }
  } catch {
    // Safe no-op
  }
}
