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

// Plays a clean harmonic arpeggio (G5 -> B5 -> D6 -> G6) upon verified Firebase payment save
export function playPaymentSavedSuccessSound(): void {
  // Phase 1: crisp upward harmonic arpeggio G5 -> B5 -> D6 -> G6
  playSoftTone(783.99, 0.0, 0.28, 0.055);
  playSoftTone(987.77, 0.1, 0.3, 0.055);
  playSoftTone(1174.66, 0.2, 0.34, 0.06);
  playSoftTone(1567.98, 0.32, 0.52, 0.065);

  // Phase 2: warm confirmation shimmer
  playSoftTone(987.77, 0.95, 0.38, 0.042);
  playSoftTone(1174.66, 1.1, 0.42, 0.048);
  playSoftTone(1567.98, 1.26, 0.58, 0.045);
}

// Plays a soft descending double tone when payout verification fails
export function playPaymentErrorSound(): void {
  playSoftTone(340, 0.0, 0.16, 0.045);
  playSoftTone(260, 0.12, 0.24, 0.045);
}

