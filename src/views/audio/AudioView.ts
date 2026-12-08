import { bus } from '@/core/EventBus';
import { save } from '@/systems/SaveManager';

export type MusicTrackId =
  | 'none'
  | 'title'
  | 'forest'
  | 'cavern'
  | 'aqueduct'
  | 'citadel'
  | 'inferno'
  | 'boss1'
  | 'boss2'
  | 'boss3'
  | 'ending';

interface NoteStep {
  lead: number;
  bass: number;
  arp?: number;
}

const TRACK_PATTERNS: Record<Exclude<MusicTrackId, 'none'>, { bpm: number; wave: OscillatorType; steps: NoteStep[] }> = {
  title: {
    bpm: 96,
    wave: 'triangle',
    steps: [
      { lead: 523.25, bass: 130.81, arp: 659.25 },
      { lead: 587.33, bass: 130.81, arp: 783.99 },
      { lead: 659.25, bass: 164.81, arp: 987.77 },
      { lead: 783.99, bass: 196.0, arp: 659.25 },
      { lead: 659.25, bass: 174.61, arp: 523.25 },
      { lead: 587.33, bass: 146.83, arp: 698.46 },
      { lead: 523.25, bass: 130.81, arp: 659.25 },
      { lead: 493.88, bass: 123.47, arp: 587.33 },
    ],
  },
  forest: {
    bpm: 112,
    wave: 'triangle',
    steps: [
      { lead: 587.33, bass: 146.83, arp: 880 },
      { lead: 659.25, bass: 146.83, arp: 739.99 },
      { lead: 739.99, bass: 185.0, arp: 880 },
      { lead: 880.0, bass: 220.0, arp: 1108.73 },
      { lead: 739.99, bass: 196.0, arp: 880 },
      { lead: 659.25, bass: 164.81, arp: 783.99 },
      { lead: 587.33, bass: 146.83, arp: 739.99 },
      { lead: 659.25, bass: 164.81, arp: 880 },
    ],
  },
  cavern: {
    bpm: 102,
    wave: 'sine',
    steps: [
      { lead: 440.0, bass: 110.0, arp: 659.25 },
      { lead: 523.25, bass: 110.0, arp: 880.0 },
      { lead: 587.33, bass: 130.81, arp: 783.99 },
      { lead: 659.25, bass: 146.83, arp: 987.77 },
      { lead: 523.25, bass: 130.81, arp: 659.25 },
      { lead: 493.88, bass: 123.47, arp: 587.33 },
      { lead: 440.0, bass: 110.0, arp: 659.25 },
      { lead: 392.0, bass: 98.0, arp: 587.33 },
    ],
  },
  aqueduct: {
    bpm: 108,
    wave: 'sine',
    steps: [
      { lead: 493.88, bass: 123.47, arp: 739.99 },
      { lead: 587.33, bass: 146.83, arp: 880.0 },
      { lead: 659.25, bass: 164.81, arp: 987.77 },
      { lead: 739.99, bass: 185.0, arp: 1174.66 },
      { lead: 659.25, bass: 164.81, arp: 880.0 },
      { lead: 587.33, bass: 146.83, arp: 739.99 },
      { lead: 523.25, bass: 130.81, arp: 659.25 },
      { lead: 587.33, bass: 146.83, arp: 783.99 },
    ],
  },
  citadel: {
    bpm: 118,
    wave: 'triangle',
    steps: [
      { lead: 659.25, bass: 164.81, arp: 987.77 },
      { lead: 783.99, bass: 164.81, arp: 1174.66 },
      { lead: 880.0, bass: 196.0, arp: 1318.51 },
      { lead: 783.99, bass: 185.0, arp: 987.77 },
      { lead: 698.46, bass: 174.61, arp: 880.0 },
      { lead: 659.25, bass: 164.81, arp: 783.99 },
      { lead: 587.33, bass: 146.83, arp: 698.46 },
      { lead: 659.25, bass: 164.81, arp: 987.77 },
    ],
  },
  inferno: {
    bpm: 128,
    wave: 'sawtooth',
    steps: [
      { lead: 293.66, bass: 73.42, arp: 440.0 },
      { lead: 311.13, bass: 73.42, arp: 466.16 },
      { lead: 349.23, bass: 87.31, arp: 523.25 },
      { lead: 392.0, bass: 98.0, arp: 587.33 },
      { lead: 349.23, bass: 87.31, arp: 523.25 },
      { lead: 311.13, bass: 77.78, arp: 466.16 },
      { lead: 293.66, bass: 73.42, arp: 440.0 },
      { lead: 261.63, bass: 65.41, arp: 392.0 },
    ],
  },
  boss1: {
    bpm: 136,
    wave: 'sawtooth',
    steps: [
      { lead: 329.63, bass: 82.41, arp: 493.88 },
      { lead: 349.23, bass: 82.41, arp: 523.25 },
      { lead: 392.0, bass: 98.0, arp: 587.33 },
      { lead: 349.23, bass: 87.31, arp: 523.25 },
      { lead: 329.63, bass: 82.41, arp: 493.88 },
      { lead: 293.66, bass: 73.42, arp: 440.0 },
      { lead: 311.13, bass: 77.78, arp: 466.16 },
      { lead: 329.63, bass: 82.41, arp: 659.25 },
    ],
  },
  boss2: {
    bpm: 148,
    wave: 'sawtooth',
    steps: [
      { lead: 392.0, bass: 98.0, arp: 587.33 },
      { lead: 415.3, bass: 98.0, arp: 622.25 },
      { lead: 466.16, bass: 116.54, arp: 698.46 },
      { lead: 523.25, bass: 130.81, arp: 783.99 },
      { lead: 466.16, bass: 116.54, arp: 698.46 },
      { lead: 415.3, bass: 103.83, arp: 622.25 },
      { lead: 392.0, bass: 98.0, arp: 587.33 },
      { lead: 349.23, bass: 87.31, arp: 698.46 },
    ],
  },
  boss3: {
    bpm: 160,
    wave: 'square',
    steps: [
      { lead: 523.25, bass: 130.81, arp: 783.99 },
      { lead: 587.33, bass: 146.83, arp: 880.0 },
      { lead: 659.25, bass: 164.81, arp: 987.77 },
      { lead: 783.99, bass: 196.0, arp: 1174.66 },
      { lead: 698.46, bass: 174.61, arp: 1046.5 },
      { lead: 659.25, bass: 164.81, arp: 987.77 },
      { lead: 783.99, bass: 196.0, arp: 1174.66 },
      { lead: 1046.5, bass: 130.81, arp: 1318.51 },
    ],
  },
  ending: {
    bpm: 92,
    wave: 'triangle',
    steps: [
      { lead: 523.25, bass: 130.81, arp: 783.99 },
      { lead: 659.25, bass: 164.81, arp: 1046.5 },
      { lead: 783.99, bass: 196.0, arp: 1174.66 },
      { lead: 1046.5, bass: 261.63, arp: 1318.51 },
      { lead: 880.0, bass: 220.0, arp: 1046.5 },
      { lead: 783.99, bass: 196.0, arp: 987.77 },
      { lead: 698.46, bass: 174.61, arp: 880.0 },
      { lead: 659.25, bass: 130.81, arp: 783.99 },
    ],
  },
};

/**
 * Self-contained Web Audio procedural synthesizer & mixer (§14).
 * Never requires external audio files, respects Master/Music/SFX volume settings,
 * ducks music by -6 dB during dialogue, crossfades tracks over 800 ms,
 * and adds ±5% random pitch variation on repeated SFX.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private currentTrack: MusicTrackId = 'none';
  private stepIndex = 0;
  private loopTimer: ReturnType<typeof setTimeout> | null = null;
  private ducked = false;
  private gestureBound = false;

  constructor() {
    this.bindGlobalUnlock();
    bus.on('dialogue:active', ({ active }) => this.setDialogueDuck(active));
    bus.on('settings:changed', () => this.applyVolumes());
  }

  private bindGlobalUnlock(): void {
    if (this.gestureBound || typeof window === 'undefined') return;
    this.gestureBound = true;

    const unlock = () => this.unlock();
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('pointerdown', unlock, { passive: true });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM' && !e.repeat) {
        const nextMuted = !save.settings.muted;
        const updated = save.updateSettings({ muted: nextMuted });
        this.applyVolumes();
        bus.emit('settings:changed', { settings: updated });
        bus.emit('toast', { text: nextMuted ? 'Audio Muted (M)' : 'Audio Unmuted (M)' });
      }
    });
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    try {
      if (!this.ctx) {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.applyVolumes();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Headless / restricted audio environment — run silently.
    }
  }

  applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const s = save.settings;
    const now = this.ctx.currentTime;
    const master = s.muted ? 0 : Math.max(0, Math.min(1, s.masterVolume));
    // -6 dB duck during dialogue ≈ ×0.5 amplitude
    const duckMult = this.ducked ? 0.5 : 1.0;
    const music = Math.max(0, Math.min(1, s.musicVolume)) * 0.22 * duckMult;
    const sfx = Math.max(0, Math.min(1, s.sfxVolume)) * 0.35;

    this.masterGain.gain.setTargetAtTime(master, now, 0.04);
    this.musicGain.gain.setTargetAtTime(music, now, 0.12);
    this.sfxGain.gain.setTargetAtTime(sfx, now, 0.03);
  }

  setDialogueDuck(active: boolean): void {
    this.ducked = active;
    this.applyVolumes();
  }

  playMusic(track: MusicTrackId): void {
    if (this.currentTrack === track) return;
    this.currentTrack = track;
    this.stepIndex = 0;
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    if (track === 'none') return;

    // 800 ms gentle crossfade swell on music bus
    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      const target =
        Math.max(0, Math.min(1, save.settings.musicVolume)) * 0.22 * (this.ducked ? 0.5 : 1);
      this.musicGain.gain.setValueAtTime(0.001, now);
      this.musicGain.gain.linearRampToValueAtTime(target, now + 0.8);
    }

    this.scheduleNextMusicStep();
  }

  private scheduleNextMusicStep(): void {
    if (this.currentTrack === 'none') return;
    const def = TRACK_PATTERNS[this.currentTrack];
    const stepMs = Math.round((60_000 / def.bpm) * 0.5);

    if (this.ctx && this.ctx.state === 'running' && this.musicGain && !save.settings.muted) {
      const note = def.steps[this.stepIndex % def.steps.length];
      const dur = stepMs / 1000;
      this.tone(this.musicGain, note.lead, def.wave, dur * 0.85, 0.24, false);
      if (this.stepIndex % 2 === 0) {
        this.tone(this.musicGain, note.bass, 'triangle', dur * 1.7, 0.32, false);
      }
      if (note.arp) {
        this.tone(this.musicGain, note.arp, 'sine', dur * 0.45, 0.12, false);
      }
    }

    this.stepIndex = (this.stepIndex + 1) % def.steps.length;
    this.loopTimer = setTimeout(() => this.scheduleNextMusicStep(), stepMs);
  }

  /** Play a named synthesized SFX with ±5% pitch variation on repeatable sounds. */
  playSfx(key: string): void {
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || save.settings.muted) return;

    const jitter = 0.95 + Math.random() * 0.1;

    switch (key) {
      case 'jump':
        this.sweep(240 * jitter, 520 * jitter, 'triangle', 0.12, 0.42);
        break;
      case 'land':
        this.sweep(150 * jitter, 75 * jitter, 'sine', 0.07, 0.26);
        break;
      case 'step':
        this.sweep(130 * jitter, 90 * jitter, 'triangle', 0.035, 0.12);
        break;
      case 'coin':
      case 'crystal':
        this.arp([880 * jitter, 1318.5 * jitter], 'sine', 0.06, 0.38);
        break;
      case 'heart':
        this.arp([523.25, 659.25, 783.99, 1046.5], 'triangle', 0.07, 0.45);
        break;
      case 'secret':
      case 'unlock-fanfare':
        this.arp([523.25, 659.25, 783.99, 1046.5, 1318.5], 'triangle', 0.09, 0.5);
        break;
      case 'checkpoint':
        this.arp([659.25, 987.77, 1318.5], 'sine', 0.08, 0.44);
        break;
      case 'stomp':
      case 'boss-hit':
        this.sweep(340 * jitter, 120 * jitter, 'square', 0.14, 0.48);
        break;
      case 'fizzle':
        this.sweep(280 * jitter, 175 * jitter, 'sawtooth', 0.13, 0.3);
        break;
      case 'hurt-crystal':
      case 'hurt-water':
      case 'hurt-ice':
      case 'hurt-fire':
      case 'hurt':
        this.sweep(320, 110, 'sawtooth', 0.18, 0.46);
        break;
      case 'death':
        this.arp([330, 277, 220, 146], 'sawtooth', 0.09, 0.45);
        break;
      case 'respawn':
        this.arp([330, 440, 659.25], 'sine', 0.06, 0.35);
        break;
      case 'ui-hover':
        this.tone(this.sfxGain, 660 * jitter, 'sine', 0.035, 0.16, false);
        break;
      case 'ui-confirm':
        this.arp([587.33, 880], 'triangle', 0.05, 0.32);
        break;
      case 'ui-back':
        this.arp([587.33, 440], 'triangle', 0.05, 0.26);
        break;
      case 'level-complete':
        this.arp([523.25, 659.25, 783.99, 1046.5], 'triangle', 0.1, 0.5);
        break;
      // Distinct per-Guardian ability SFX (§14)
      case 'ability-crystal-dash':
        this.arp([987.77 * jitter, 1480 * jitter, 1975 * jitter], 'sine', 0.045, 0.42);
        break;
      case 'ability-tide-pulse':
      case 'ability-water-glide':
        this.sweep(190 * jitter, 460 * jitter, 'sine', 0.22, 0.45);
        break;
      case 'ability-bubble-shield':
        this.arp([440 * jitter, 660 * jitter, 880 * jitter], 'sine', 0.06, 0.38);
        break;
      case 'ability-freeze-ray':
      case 'ability-ice-block':
      case 'ability-ice-slide':
        this.arp([1174 * jitter, 1568 * jitter, 1396 * jitter], 'triangle', 0.045, 0.4);
        break;
      case 'ability-fire-blast':
      case 'ability-flame-dash':
        this.sweep(420 * jitter, 115 * jitter, 'sawtooth', 0.19, 0.46);
        break;
      case 'ability-heat-aura':
        this.arp([293.66, 440, 587.33], 'sawtooth', 0.07, 0.36);
        break;
      case 'boss-roar':
        this.sweep(160, 58, 'sawtooth', 0.4, 0.55);
        break;
      default:
        this.tone(this.sfxGain, 520 * jitter, 'triangle', 0.06, 0.22, false);
        break;
    }
  }

  private tone(
    dest: AudioNode,
    freq: number,
    type: OscillatorType,
    durationSec: number,
    volume: number,
    jitter: boolean,
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * (jitter ? 0.96 + Math.random() * 0.08 : 1), now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.03, durationSec));

    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private sweep(
    startFreq: number,
    endFreq: number,
    type: OscillatorType,
    durationSec: number,
    volume: number,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + durationSec);

    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private arp(
    freqs: number[],
    type: OscillatorType,
    stepSec: number,
    volume: number,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = this.ctx.currentTime + idx * stepSec;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(volume, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + stepSec * 1.25);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + stepSec * 1.3);
    });
  }
}

export const audio = new AudioEngine();
