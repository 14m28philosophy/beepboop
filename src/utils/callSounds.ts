// Lightweight Web Audio synthesized acoustic cues for BeepBoop group calls
// Zero external asset URLs; safe against autoplay blocks.

let sharedCueCtx: AudioContext | null = null;

function getCueAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCueCtx || sharedCueCtx.state === 'closed') {
    sharedCueCtx = new AudioCtx();
  }
  if (sharedCueCtx.state === 'suspended') {
    void sharedCueCtx.resume().catch(() => {});
  }
  return sharedCueCtx;
}

function playSoftTone(
  freq: number,
  delaySec: number,
  durationSec: number,
  peakGain = 0.05
): void {
  const ctx = getCueAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Ignore Web Audio cue errors when autoplay is blocked
  }
}

export function playCallJoinCue(): void {
  playSoftTone(523.25, 0, 0.14, 0.045); // C5
  playSoftTone(659.25, 0.09, 0.18, 0.045); // E5
}

export function playCallLeaveCue(): void {
  playSoftTone(587.33, 0, 0.13, 0.04); // D5
  playSoftTone(440.0, 0.09, 0.18, 0.035); // A4
}

export function playIncomingRingPulse(): void {
  playSoftTone(587.33, 0, 0.22, 0.045); // D5
  playSoftTone(783.99, 0.16, 0.3, 0.045); // G5
}

export function unlockCueAudio(): void {
  const ctx = getCueAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.00001, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.02);
  } catch {
    // Ignore autoplay unlock errors
  }
}

// Plays a clean 3.0-second celebratory chime sequence upon verified Firebase payment save
export function playPaymentSavedSuccessSound(): void {
  // Phase 1 (0.0s - 0.9s): crisp upward arpeggio C5 -> E5 -> G5 -> C6
  playSoftTone(523.25, 0.0, 0.28, 0.055);
  playSoftTone(659.25, 0.14, 0.28, 0.055);
  playSoftTone(783.99, 0.28, 0.32, 0.06);
  playSoftTone(1046.5, 0.44, 0.45, 0.065);

  // Phase 2 (1.05s - 1.95s): warm confirmation shimmer E5 -> G5 -> B5
  playSoftTone(659.25, 1.05, 0.36, 0.045);
  playSoftTone(783.99, 1.2, 0.4, 0.05);
  playSoftTone(987.77, 1.38, 0.55, 0.045);

  // Phase 3 (2.05s - 3.0s): final resolved tonic chord C6 + G5 sustain
  playSoftTone(783.99, 2.05, 0.92, 0.042);
  playSoftTone(1046.5, 2.08, 0.92, 0.055);
}

