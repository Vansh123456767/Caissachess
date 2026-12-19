import { SoundThemeId } from '../types/chess';

// Synthesized acoustic chess sound effects + Voice Move Announcer (zero external asset failures)
class SoundFX {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public enabled = true;
  public hapticsEnabled = true;
  public theme: SoundThemeId = 'standard';

  private getCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (!this.ctx) return null;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.masterGain || !this.compressor) {
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-10, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(12, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.08, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.9, this.ctx.currentTime);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (!this.noiseBuffer) {
      const sampleRate = this.ctx.sampleRate || 44100;
      const length = Math.floor(sampleRate * 0.25);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      // Slightly shaped noise for warmer wood/felt transients
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.35 * white) / 1.35;
        data[i] = white * 0.72 + last * 0.28;
      }
      this.noiseBuffer = buffer;
    }

    return this.ctx;
  }

  private getOutputNode(): AudioNode | null {
    const ctx = this.getCtx();
    if (!ctx || !this.compressor) return null;
    return this.compressor;
  }

  private jitter(amount = 0.03): number {
    return 1 + (Math.random() * 2 - 1) * amount;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.14,
    delay = 0,
    endFreq?: number,
    lowpassHz?: number
  ) {
    const ctx = this.getCtx();
    const out = this.getOutputNode();
    if (!ctx || !out) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), now);
    const targetFreq = Math.max(28, endFreq ?? freq * 0.55);
    osc.frequency.exponentialRampToValueAtTime(targetFreq, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.004, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (lowpassHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lowpassHz, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private playNoiseBurst(
    duration: number,
    filterFreq: number,
    filterType: BiquadFilterType = 'bandpass',
    q = 2.4,
    gainVal = 0.2,
    delay = 0
  ) {
    const ctx = this.getCtx();
    const out = this.getOutputNode();
    if (!ctx || !out || !this.noiseBuffer) return;

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.002, duration * 0.15));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    const maxOffset = Math.max(0, this.noiseBuffer.duration - duration - 0.02);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
    src.start(now, offset, duration + 0.01);
  }

  private playMoveLayers(delay = 0, gainScale = 1) {
    const j = this.jitter(0.035);
    if (this.theme === 'wood') {
      // Warm mahogany tournament thud + soft felt contact
      this.playNoiseBurst(0.018, 1280 * j, 'bandpass', 2.2, 0.24 * gainScale, delay);
      this.playTone(142 * j, 0.072, 'sine', 0.34 * gainScale, delay, 62 * j, 520);
      this.playTone(310 * j, 0.026, 'triangle', 0.1 * gainScale, delay + 0.002, 165 * j, 900);
    } else if (this.theme === 'futuristic') {
      // Sleek magnetic glass lock
      this.playNoiseBurst(0.01, 3100 * j, 'bandpass', 3.2, 0.09 * gainScale, delay);
      this.playTone(580 * j, 0.052, 'sine', 0.17 * gainScale, delay, 310 * j);
      this.playTone(1160 * j, 0.028, 'sine', 0.05 * gainScale, delay + 0.003, 720 * j);
    } else if (this.theme === 'retro') {
      // Crisp filtered chiptune blip + micro noise tick
      this.playNoiseBurst(0.01, 2200 * j, 'highpass', 1.4, 0.08 * gainScale, delay);
      this.playTone(350 * j, 0.042, 'square', 0.1 * gainScale, delay, 195 * j, 1600);
    } else if (this.theme === 'shogi') {
      // Sharp hinoki cypress koma snap
      this.playNoiseBurst(0.016, 3050 * j, 'bandpass', 3.8, 0.3 * gainScale, delay);
      this.playTone(540 * j, 0.024, 'triangle', 0.18 * gainScale, delay, 230 * j, 2200);
      this.playTone(148 * j, 0.048, 'sine', 0.26 * gainScale, delay + 0.003, 78 * j, 650);
    } else {
      // Standard: crisp Staunton piece on wooden board with felt bottom
      this.playNoiseBurst(0.015, 1780 * j, 'bandpass', 2.6, 0.25 * gainScale, delay);
      this.playTone(172 * j, 0.058, 'sine', 0.28 * gainScale, delay, 76 * j, 620);
      this.playTone(375 * j, 0.022, 'triangle', 0.11 * gainScale, delay + 0.002, 190 * j, 1200);
    }
  }

  private playCaptureLayers(delay = 0) {
    const j = this.jitter(0.035);
    if (this.theme === 'wood') {
      // Stage 1: wooden piece strike at 0ms
      this.playNoiseBurst(0.018, 2350 * j, 'bandpass', 2.8, 0.34, delay);
      this.playTone(390 * j, 0.026, 'triangle', 0.18, delay, 185 * j, 1400);
      // Stage 2: weighted board slam at +19ms
      this.playNoiseBurst(0.034, 1050 * j, 'bandpass', 2.0, 0.3, delay + 0.019);
      this.playTone(152 * j, 0.088, 'sine', 0.42, delay + 0.019, 52 * j, 540);
      this.playTone(265 * j, 0.032, 'triangle', 0.14, delay + 0.021, 125 * j, 950);
    } else if (this.theme === 'futuristic') {
      // Phase displace + sub-bass lock
      this.playNoiseBurst(0.016, 3600 * j, 'highpass', 1.8, 0.14, delay);
      this.playTone(840 * j, 0.036, 'sawtooth', 0.1, delay, 260 * j, 2400);
      this.playNoiseBurst(0.028, 1300 * j, 'bandpass', 2.2, 0.16, delay + 0.016);
      this.playTone(205 * j, 0.08, 'sine', 0.28, delay + 0.016, 58 * j, 700);
    } else if (this.theme === 'retro') {
      // Punchy 8-bit strike + crunch
      this.playNoiseBurst(0.032, 1900 * j, 'bandpass', 1.6, 0.16, delay);
      this.playTone(540 * j, 0.032, 'square', 0.11, delay, 160 * j, 1800);
      this.playTone(240 * j, 0.065, 'square', 0.12, delay + 0.022, 85 * j, 1100);
    } else if (this.theme === 'shogi') {
      // Forceful double cypress pachi-thwack
      this.playNoiseBurst(0.016, 3450 * j, 'bandpass', 3.6, 0.38, delay);
      this.playTone(640 * j, 0.024, 'triangle', 0.22, delay, 250 * j, 2600);
      this.playNoiseBurst(0.026, 1900 * j, 'bandpass', 2.8, 0.34, delay + 0.016);
      this.playTone(170 * j, 0.062, 'sine', 0.36, delay + 0.016, 68 * j, 780);
    } else {
      // Standard: sharp hardwood piece collision + decisive board landing
      this.playNoiseBurst(0.016, 2650 * j, 'bandpass', 3.0, 0.36, delay);
      this.playTone(465 * j, 0.024, 'triangle', 0.19, delay, 210 * j, 1700);
      this.playNoiseBurst(0.032, 1220 * j, 'bandpass', 2.2, 0.32, delay + 0.016);
      this.playTone(188 * j, 0.075, 'sine', 0.38, delay + 0.016, 60 * j, 680);
      this.playTone(320 * j, 0.028, 'triangle', 0.14, delay + 0.018, 145 * j, 1150);
    }
  }

  public vibrate(pattern: number | number[]) {
    if (!this.hapticsEnabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore browser haptic permission/device restrictions
    }
  }

  move() {
    this.playMoveLayers(0, 1);
    this.vibrate(12);
  }

  capture() {
    this.playCaptureLayers(0);
    this.vibrate([22, 18, 16]);
  }

  castle() {
    this.playMoveLayers(0, 0.95);
    this.playMoveLayers(0.082, 1.05);
    this.vibrate([14, 24, 14]);
  }

  check() {
    this.playMoveLayers(0, 0.85);
    this.vibrate([32, 22, 32]);
    if (this.theme === 'futuristic') {
      this.playTone(760, 0.11, 'sine', 0.15, 0.012, 740);
      this.playTone(1015, 0.13, 'sine', 0.1, 0.048, 990);
    } else if (this.theme === 'retro') {
      this.playTone(660, 0.065, 'square', 0.09, 0.01, 650, 2200);
      this.playTone(880, 0.09, 'square', 0.09, 0.06, 860, 2200);
    } else if (this.theme === 'shogi') {
      this.playTone(510, 0.095, 'triangle', 0.18, 0.012, 480, 1800);
      this.playTone(720, 0.11, 'sine', 0.13, 0.045, 690);
    } else if (this.theme === 'wood') {
      this.playTone(523.25, 0.12, 'sine', 0.16, 0.014, 510);
      this.playTone(783.99, 0.14, 'sine', 0.11, 0.045, 765);
    } else {
      this.playTone(587.33, 0.12, 'sine', 0.16, 0.012, 575);
      this.playTone(880, 0.14, 'sine', 0.1, 0.045, 865);
    }
  }

  clockTick() {
    this.playNoiseBurst(0.012, 2400, 'bandpass', 3.2, 0.16, 0);
    this.playTone(390, 0.032, 'triangle', 0.11, 0, 220, 1200);
  }

  lowTime() {
    this.playTone(740, 0.09, 'sine', 0.14, 0, 710);
    this.vibrate(25);
  }

  victory() {
    this.playTone(440, 0.12, 'triangle', 0.14, 0, 440, 1800);
    this.playTone(554.37, 0.12, 'triangle', 0.14, 0.09, 554.37, 1800);
    this.playTone(659.25, 0.22, 'triangle', 0.16, 0.18, 659.25, 2200);
    this.vibrate([25, 35, 25, 35, 60]);
  }

  defeat() {
    this.playTone(330, 0.14, 'sine', 0.12, 0, 315);
    this.playTone(246.94, 0.24, 'sine', 0.13, 0.11, 225);
    this.vibrate([45, 30, 45]);
  }

  error() {
    this.playTone(165, 0.12, 'sawtooth', 0.1, 0, 130, 700);
    this.vibrate([18, 24, 18]);
  }

  spell() {
    this.playTone(520, 0.12, 'sine', 0.11, 0, 620);
    this.playTone(780, 0.16, 'triangle', 0.12, 0.06, 880, 2000);
  }

  portal() {
    this.playTone(300, 0.16, 'sine', 0.12, 0, 480);
    this.playTone(620, 0.2, 'sine', 0.12, 0.05, 760);
  }

  shatter() {
    this.playNoiseBurst(0.08, 1800, 'bandpass', 1.4, 0.24, 0);
    this.playTone(145, 0.16, 'sawtooth', 0.14, 0, 75, 900);
    this.playTone(95, 0.2, 'triangle', 0.14, 0.025, 55, 600);
  }

  private musicTimer: number | null = null;
  private musicStep = 0;
  private urgentTempo = false;

  setFocusMusic(active: boolean, urgent = false) {
    this.urgentTempo = urgent;
    if (!active || !this.enabled || typeof window === 'undefined') {
      if (this.musicTimer !== null) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      return;
    }
    if (this.musicTimer !== null) return;
    const notes = [220, 261.63, 329.63, 392.0, 293.66, 349.23, 440, 329.63];
    this.musicTimer = window.setInterval(() => {
      if (!this.enabled) return;
      const note = notes[this.musicStep % notes.length];
      this.musicStep += 1;
      const mult = this.urgentTempo ? 1.25 : 1;
      this.playTone(note * mult, this.urgentTempo ? 0.28 : 0.65, 'sine', 0.032, 0, note * mult);
    }, 950);
  }
}

export const soundFX = new SoundFX();

export function sanToSpoken(san: string): string {
  if (!san) return '';
  let text = san;
  if (text.startsWith('O-O-O')) {
    text = text.replace('O-O-O', 'Castles queenside');
  } else if (text.startsWith('O-O')) {
    text = text.replace('O-O', 'Castles kingside');
  } else {
    text = text
      .replace(/^K/, 'King ')
      .replace(/^Q/, 'Queen ')
      .replace(/^R/, 'Rook ')
      .replace(/^B/, 'Bishop ')
      .replace(/^N/, 'Knight ')
      .replace(/x/g, ' takes ')
      .replace(/=Q/g, ' promotes to Queen')
      .replace(/=R/g, ' promotes to Rook')
      .replace(/=B/g, ' promotes to Bishop')
      .replace(/=N/g, ' promotes to Knight');
  }
  text = text.replace(/\+/g, ', check').replace(/#/g, ', checkmate');
  return text.trim();
}

export function stopSpeech() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore speech synthesis restrictions
  }
}

export function announceAnalysisText(text: string, enabled?: boolean) {
  if (!enabled || !text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.1;
    utter.volume = 0.85;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis restrictions
  }
}

export function announceMove(san: string, enabled?: boolean) {
  if (!enabled || !san || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  announceAnalysisText(sanToSpoken(san), true);
}

