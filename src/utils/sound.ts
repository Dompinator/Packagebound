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

  playDelivery() {
    this.playTone(587.33, 0.07, 'square', 0.05, 0);
    this.playTone(880, 0.16, 'square', 0.06, 0.07);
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
