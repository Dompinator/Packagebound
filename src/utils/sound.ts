import { SkinRarity } from '../types/game';

class RetroSoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.06,
    delay = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playBuy() {
    this.playTone(220, 0.06, 'triangle', 0.08, 0);
    this.playTone(330, 0.08, 'square', 0.05, 0.05);
  }

  playLock(locked: boolean) {
    if (locked) {
      this.playTone(440, 0.05, 'square', 0.05, 0);
      this.playTone(620, 0.07, 'square', 0.05, 0.045);
    } else {
      this.playTone(580, 0.05, 'square', 0.05, 0);
      this.playTone(390, 0.07, 'square', 0.05, 0.045);
    }
  }

  playPickup() {
    this.playTone(340, 0.045, 'triangle', 0.05, 0);
    this.playTone(510, 0.055, 'triangle', 0.045, 0.03);
  }

  playDrop() {
    this.playTone(260, 0.05, 'triangle', 0.055, 0);
    this.playTone(190, 0.06, 'sine', 0.05, 0.035);
  }

  playMutation() {
    this.playTone(523.25, 0.08, 'triangle', 0.06, 0);
    this.playTone(659.25, 0.08, 'triangle', 0.06, 0.07);
    this.playTone(783.99, 0.14, 'triangle', 0.06, 0.14);
  }

  playThunderStrike() {
    this.playTone(980, 0.05, 'sawtooth', 0.09, 0);
    this.playTone(150, 0.25, 'sawtooth', 0.08, 0.04);
    this.playTone(95, 0.3, 'triangle', 0.09, 0.12);
  }

  playVoidCutscene() {
    this.playTone(110, 0.35, 'sawtooth', 0.08, 0);
    this.playTone(164.81, 0.3, 'triangle', 0.07, 0.08);
    this.playTone(329.63, 0.3, 'triangle', 0.06, 0.18);
    this.playTone(659.25, 0.4, 'sine', 0.07, 0.28);
  }

  playStarstruckCutscene() {
    this.playTone(659.25, 0.08, 'sine', 0.07, 0);
    this.playTone(880, 0.08, 'sine', 0.07, 0.07);
    this.playTone(1174.66, 0.12, 'triangle', 0.07, 0.14);
    this.playTone(1567.98, 0.25, 'sine', 0.07, 0.22);
  }

  playEclipsedMutation() {
    this.playTone(130.81, 0.28, 'sawtooth', 0.08, 0);
    this.playTone(261.63, 0.22, 'triangle', 0.07, 0.08);
    this.playTone(523.25, 0.24, 'square', 0.06, 0.16);
    this.playTone(1046.5, 0.4, 'sine', 0.08, 0.24);
  }

  playVoidOpening() {
    this.playTone(65.41, 0.8, 'sawtooth', 0.08, 0);
    this.playTone(98.0, 0.7, 'triangle', 0.08, 0.35);
    this.playTone(146.83, 0.6, 'sawtooth', 0.07, 0.75);
    // Space-time tear crack
    this.playTone(620, 0.08, 'sawtooth', 0.09, 1.35);
    this.playTone(82.41, 0.9, 'sawtooth', 0.1, 1.42);
    this.playTone(220, 0.55, 'triangle', 0.08, 1.55);
    this.playTone(440, 0.6, 'triangle', 0.07, 1.95);
    this.playTone(659.25, 0.7, 'sine', 0.08, 2.35);
    this.playTone(880, 0.85, 'sine', 0.07, 2.75);
  }

  playEclipseOpening() {
    // 0s - 7s: Ominous deep rumble & rising lunar tension beats
    this.playTone(55.0, 2.2, 'sawtooth', 0.07, 0.0);
    this.playTone(61.74, 2.2, 'triangle', 0.07, 1.8);
    this.playTone(73.42, 2.0, 'sawtooth', 0.08, 3.6);
    this.playTone(87.31, 1.6, 'sawtooth', 0.085, 5.2);
    this.playTone(110.0, 1.2, 'triangle', 0.085, 6.2);
    // Heartbeat thumps leading up to totality
    this.playTone(58.0, 0.25, 'sine', 0.11, 4.5);
    this.playTone(64.0, 0.25, 'sine', 0.11, 5.4);
    this.playTone(72.0, 0.25, 'sine', 0.12, 6.1);
    this.playTone(82.0, 0.25, 'sine', 0.12, 6.7);
    // 7.1s: TOTALITY IMPACT & DIAMOND RING!
    this.playTone(65.41, 1.8, 'sawtooth', 0.11, 7.1);
    this.playTone(130.81, 1.6, 'sawtooth', 0.09, 7.12);
    this.playTone(329.63, 1.2, 'square', 0.07, 7.15);
    this.playTone(493.88, 1.4, 'triangle', 0.08, 7.35);
    this.playTone(659.25, 1.8, 'sine', 0.09, 7.6);
    this.playTone(987.77, 2.2, 'sine', 0.08, 8.0);
    // 9s - 13.5s: Sustained celestial crimson-gold shimmer
    this.playTone(246.94, 2.4, 'triangle', 0.06, 9.2);
    this.playTone(392.0, 2.2, 'sine', 0.06, 10.0);
    this.playTone(783.99, 2.2, 'sine', 0.055, 11.0);
  }

  playDelivery() {
    this.playTone(587.33, 0.07, 'square', 0.05, 0);
    this.playTone(880, 0.16, 'square', 0.06, 0.07);
  }

  playGoldenDelivery() {
    this.playTone(523.25, 0.07, 'square', 0.06, 0);
    this.playTone(659.25, 0.07, 'square', 0.06, 0.07);
    this.playTone(783.99, 0.08, 'square', 0.07, 0.14);
    this.playTone(1046.5, 0.28, 'triangle', 0.09, 0.22);
  }

  playFallOff() {
    this.playTone(280, 0.09, 'sawtooth', 0.06, 0);
    this.playTone(160, 0.18, 'sawtooth', 0.06, 0.08);
  }

  playRouletteTick(pitchBoost = 0) {
    this.playTone(820 + pitchBoost * 180, 0.025, 'triangle', 0.045, 0);
  }

  playChestReveal(rarity: SkinRarity) {
    if (rarity === 'Legendary') {
      this.playTone(261.63, 0.12, 'sawtooth', 0.06, 0);
      this.playTone(523.25, 0.1, 'square', 0.06, 0.08);
      this.playTone(659.25, 0.1, 'square', 0.06, 0.16);
      this.playTone(783.99, 0.12, 'square', 0.07, 0.24);
      this.playTone(1046.5, 0.35, 'triangle', 0.09, 0.33);
    } else if (rarity === 'Epic' || rarity === 'Rare') {
      this.playTone(440, 0.09, 'triangle', 0.07, 0);
      this.playTone(554.37, 0.09, 'triangle', 0.07, 0.08);
      this.playTone(659.25, 0.12, 'square', 0.06, 0.16);
      this.playTone(880, 0.24, 'triangle', 0.08, 0.24);
    } else {
      this.playTone(392, 0.08, 'triangle', 0.06, 0);
      this.playTone(523.25, 0.18, 'triangle', 0.07, 0.08);
    }
  }
}

export const soundEngine = new RetroSoundEngine();
