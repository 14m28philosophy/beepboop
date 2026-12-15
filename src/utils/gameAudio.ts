// Synthesized Web Audio API sound effects for the native BeepBoop Arcade

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: OscillatorType,
  volume = 0.08,
  delaySec = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const startAt = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), startAt);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startAt + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(volume, startAt + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + durationSec + 0.02);
  } catch {
    // Ignore Web Audio errors when autoplay is restricted
  }
}

export function playGameCoinFx(enabled: boolean): void {
  if (!enabled) return;
  playTone(880, 1320, 0.08, 'sine', 0.07, 0);
  playTone(1320, 1760, 0.11, 'triangle', 0.06, 0.055);
}

export function playGameLaserFx(enabled: boolean): void {
  if (!enabled) return;
  playTone(740, 260, 0.07, 'triangle', 0.035, 0);
}

export function playGameBrickHitFx(enabled: boolean): void {
  if (!enabled) return;
  playTone(520, 780, 0.065, 'sine', 0.06, 0);
}

export function playGamePowerupFx(enabled: boolean): void {
  if (!enabled) return;
  playTone(440, 660, 0.09, 'triangle', 0.07, 0);
  playTone(660, 990, 0.11, 'triangle', 0.07, 0.07);
  playTone(990, 1320, 0.14, 'sine', 0.06, 0.14);
}

export function playGameDamageFx(enabled: boolean): void {
  if (!enabled) return;
  playTone(210, 65, 0.22, 'sawtooth', 0.09, 0);
}

export function playGameOverFx(enabled: boolean): void {
  if (!enabled) return;
  playTone(420, 310, 0.14, 'triangle', 0.08, 0);
  playTone(310, 220, 0.16, 'triangle', 0.08, 0.13);
  playTone(220, 130, 0.28, 'sine', 0.08, 0.28);
}

export function playGameVictoryFx(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 523.25, 0.1, 'triangle', 0.07, 0);
  playTone(659.25, 659.25, 0.1, 'triangle', 0.07, 0.09);
  playTone(783.99, 783.99, 0.11, 'triangle', 0.07, 0.18);
  playTone(1046.5, 1046.5, 0.22, 'sine', 0.08, 0.27);
}
