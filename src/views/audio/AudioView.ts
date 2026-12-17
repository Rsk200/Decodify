import { bus } from '@/core/EventBus';
import { save } from '@/systems/SaveManager';
import { SONGS, midiHz, stepEvents } from '@/views/audio/score';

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

/**
 * Synthesized audio (`src/views/audio/AudioView.ts`): no sample files, so nothing to load and
 * nothing to fail offline. Music comes from `score.ts`, played by a look-ahead scheduler through
 * a shared convolution reverb; SFX are layered oscillators and filtered noise.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private currentTrack: MusicTrackId = 'none';
  private stepIndex = 0;
  private loopTimer: ReturnType<typeof setTimeout> | null = null;
  private reverb: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private trackBus: GainNode | null = null;
  private nextStepAt = 0;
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

        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.value = -14;
        limiter.ratio.value = 5;
        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(limiter);
        limiter.connect(this.ctx.destination);
        this.buildSpace();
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
    const music = Math.max(0, Math.min(1, s.musicVolume)) * 0.85 * duckMult;
    const sfx = Math.max(0, Math.min(1, s.sfxVolume)) * 0.75;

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
    const old = this.trackBus;
    this.trackBus = null;
    if (old && this.ctx) {
      const now = this.ctx.currentTime;
      old.gain.cancelScheduledValues(now);
      old.gain.setTargetAtTime(0, now, 0.16);
      setTimeout(() => old.disconnect(), 1400);
    }
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    if (track === 'none') return;

    this.scheduleMusic();
  }

  /** Shared hall reverb and white-noise source. */
  private buildSpace(): void {
    if (!this.ctx || !this.musicGain) return;
    const rate = this.ctx.sampleRate;
    const noise = this.ctx.createBuffer(1, rate, rate);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuffer = noise;

    const len = Math.floor(rate * 2.2);
    const hall = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = hall.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    }
    this.reverb = this.ctx.createConvolver();
    this.reverb.buffer = hall;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.5;
    this.reverb.connect(wet);
    wet.connect(this.musicGain);
  }

  /** Books notes ~300 ms ahead on the audio clock, so timer jitter never reaches the music. */
  private scheduleMusic(): void {
    if (this.currentTrack === 'none') return;
    const song = SONGS[this.currentTrack];
    const stepSec = 60 / song.bpm / 4;
    if (this.ctx && this.ctx.state === 'running' && this.musicGain) {
      const now = this.ctx.currentTime;
      if (!this.trackBus) {
        this.trackBus = this.ctx.createGain();
        this.trackBus.gain.setValueAtTime(0.0001, now);
        this.trackBus.gain.exponentialRampToValueAtTime(1, now + 0.9);
        this.trackBus.connect(this.musicGain);
        this.nextStepAt = now + 0.06;
      }
      if (this.nextStepAt < now - 0.5) this.nextStepAt = now + 0.05; // tab was asleep
      while (this.nextStepAt < now + 0.3) {
        for (const ev of stepEvents(song, this.stepIndex)) {
          if (ev.kind === 'note') this.voice(ev.voice, midiHz(ev.midi), this.nextStepAt, ev.steps * stepSec, ev.gain);
          else this.drum(ev.drum, this.nextStepAt, ev.gain);
        }
        this.stepIndex += 1;
        this.nextStepAt += stepSec;
      }
    }
    this.loopTimer = setTimeout(() => this.scheduleMusic(), 90);
  }

  private voice(kind: 'pad' | 'bass' | 'pluck' | 'lead', hz: number, at: number, dur: number, gain: number): void {
    if (!this.ctx || !this.trackBus) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const env = this.ctx.createGain();
    filter.connect(env);
    env.connect(this.trackBus);
    const end = at + dur;
    env.gain.setValueAtTime(0.0001, at);
    const saw = (detune: number, type: OscillatorType = 'sawtooth', mult = 1) => {
      const o = this.ctx!.createOscillator();
      o.type = type;
      o.frequency.value = hz * mult;
      o.detune.value = detune;
      o.connect(filter);
      o.start(at);
      o.stop(end + 0.5);
      return o;
    };
    if (kind === 'pad') {
      filter.frequency.setValueAtTime(500, at);
      filter.frequency.linearRampToValueAtTime(1300, at + dur * 0.5);
      filter.frequency.linearRampToValueAtTime(600, end);
      env.gain.linearRampToValueAtTime(gain, at + Math.min(0.6, dur * 0.3));
      env.gain.setValueAtTime(gain, end - 0.1);
      env.gain.linearRampToValueAtTime(0.0001, end + 0.45);
      saw(-8);
      saw(8);
      if (this.reverb) env.connect(this.reverb);
    } else if (kind === 'bass') {
      filter.frequency.setValueAtTime(900, at);
      filter.frequency.exponentialRampToValueAtTime(180, at + Math.min(0.35, dur));
      env.gain.linearRampToValueAtTime(gain, at + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, end);
      saw(0);
      saw(0, 'sine', 0.5);
    } else if (kind === 'pluck') {
      filter.frequency.setValueAtTime(5200, at);
      filter.frequency.exponentialRampToValueAtTime(700, at + 0.28);
      env.gain.linearRampToValueAtTime(gain, at + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
      saw(0, 'triangle');
      saw(4, 'sine', 2);
      if (this.reverb) env.connect(this.reverb);
    } else {
      filter.frequency.value = 2600;
      env.gain.linearRampToValueAtTime(gain, at + 0.05);
      env.gain.setValueAtTime(gain, Math.max(at + 0.06, end - 0.08));
      env.gain.linearRampToValueAtTime(0.0001, end + 0.12);
      const a = saw(-4, 'triangle');
      const b = saw(5, 'square');
      b.detune.value = 5;
      const vib = this.ctx.createOscillator();
      const depth = this.ctx.createGain();
      vib.frequency.value = 5.2;
      depth.gain.value = 7;
      vib.connect(depth);
      depth.connect(a.detune);
      depth.connect(b.detune);
      vib.start(at + 0.18);
      vib.stop(end + 0.5);
      if (this.reverb) env.connect(this.reverb);
    }
  }

  private drum(kind: 'kick' | 'snare' | 'hat' | 'tom', at: number, gain: number): void {
    if (!this.ctx || !this.trackBus) return;
    const env = this.ctx.createGain();
    env.connect(this.trackBus);
    if (kind === 'kick' || kind === 'tom') {
      const o = this.ctx.createOscillator();
      o.frequency.setValueAtTime(kind === 'kick' ? 150 : 190, at);
      o.frequency.exponentialRampToValueAtTime(kind === 'kick' ? 42 : 78, at + 0.12);
      env.gain.setValueAtTime(gain, at);
      env.gain.exponentialRampToValueAtTime(0.0001, at + (kind === 'kick' ? 0.24 : 0.36));
      o.connect(env);
      o.start(at);
      o.stop(at + 0.4);
      if (kind === 'tom' && this.reverb) env.connect(this.reverb);
      return;
    }
    const len = kind === 'hat' ? 0.05 : 0.17;
    env.gain.setValueAtTime(gain, at);
    env.gain.exponentialRampToValueAtTime(0.0001, at + len);
    this.noiseInto(env, kind === 'hat' ? 'highpass' : 'bandpass', kind === 'hat' ? 7000 : 1900, at, len);
  }

  private noiseInto(dest: AudioNode, type: BiquadFilterType, hz: number, at: number, dur: number, toHz = hz): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(hz, at);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, toHz), at + dur);
    src.connect(f);
    f.connect(dest);
    src.start(at, Math.random() * 0.6, dur + 0.05);
  }

  /** Filtered noise burst on the SFX bus: blades, air and impact. */
  private noise(type: BiquadFilterType, fromHz: number, toHz: number, durationSec: number, volume: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + durationSec * 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    g.connect(this.sfxGain);
    this.noiseInto(g, type, fromHz, now, durationSec, toHz);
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
      case 'slash':
        this.noise('bandpass', 5200 * jitter, 900, 0.14, 0.55);
        this.sweep(900 * jitter, 300, 'triangle', 0.08, 0.12);
        break;
      case 'whoosh':
        this.noise('bandpass', 700, 2600 * jitter, 0.24, 1);
        break;
      case 'hit':
        this.noise('lowpass', 3800, 300, 0.12, 0.7);
        this.sweep(230 * jitter, 70, 'triangle', 0.13, 0.5);
        break;
      case 'clang':
        this.arp([1720 * jitter, 2590 * jitter], 'triangle', 0.02, 0.26);
        this.ringOut(1180 * jitter, 0.4, 0.2);
        this.noise('highpass', 5000, 3000, 0.05, 0.4);
        break;
      case 'deflect':
        this.ringOut(1560 * jitter, 0.5, 0.26);
        this.sweep(500, 1900 * jitter, 'sine', 0.16, 0.36);
        break;
      case 'spring':
        this.sweep(180 * jitter, 880 * jitter, 'sine', 0.2, 0.45);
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
      case 'boss-hit':
        this.ringOut(620 * jitter, 0.5, 0.24);
        this.noise('lowpass', 2600, 160, 0.26, 0.8);
        this.sweep(190, 44, 'sine', 0.3, 0.6);
        break;
      case 'stomp':
        this.noise('lowpass', 2400, 200, 0.12, 0.6);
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
        this.sweep(150, 40, 'sawtooth', 0.8, 0.5);
        this.sweep(97, 34, 'square', 0.9, 0.3);
        this.noise('bandpass', 900, 160, 0.9, 0.6);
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

  /** Struck-metal partials. */
  private ringOut(hz: number, durationSec: number, volume: number): void {
    if (!this.sfxGain) return;
    for (const [m, v] of [[1, 1], [2.76, 0.5], [5.4, 0.25]] as const) {
      this.tone(this.sfxGain, hz * m, 'sine', durationSec / Math.sqrt(m), volume * v, false);
    }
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
