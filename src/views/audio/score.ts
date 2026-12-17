import type { MusicTrackId } from '@/views/audio/AudioView';

/**
 * Original score (`src/views/audio/score.ts`).
 *
 * Every piece is written as chords, a melody and a groove over 16th-note steps. The arranger adds
 * layers as the loop repeats, so stages build up instead of cycling one short phrase.
 */
export type Drum = 'kick' | 'snare' | 'hat' | 'tom';
export type StepEvent =
  | { kind: 'note'; voice: 'pad' | 'bass' | 'pluck' | 'lead'; midi: number; steps: number; gain: number }
  | { kind: 'drum'; drum: Drum; gain: number };

export interface Song {
  bpm: number;
  /** One chord per bar, as MIDI notes; the first is the root. */
  chords: number[][];
  /** Melody per bar: `[step, midi, length in steps]`. */
  melody: Array<Array<[number, number, number]>>;
  /** 16-character patterns, `x` = hit. */
  drums: Partial<Record<Drum, string>>;
  /** Order in which chord tones are plucked; `-` rests. */
  arp: string;
  bass: string;
  mix: { pad: number; bass: number; pluck: number; lead: number; drums: number };
}

export const midiHz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

const CALM = { pad: 0.07, bass: 0.17, pluck: 0.12, lead: 0.08, drums: 0.5 };

export const SONGS: Record<Exclude<MusicTrackId, 'none'>, Song> = {
  // D minor, noble and wide
  title: {
    bpm: 84,
    chords: [[50, 57, 62, 65], [46, 53, 58, 62], [53, 57, 60, 65], [48, 55, 60, 64]],
    melody: [[[0, 74, 6], [6, 77, 2], [8, 81, 8]], [[0, 82, 4], [4, 81, 4], [8, 77, 8]], [[0, 76, 4], [4, 77, 4], [8, 81, 6], [14, 79, 2]], [[0, 76, 12]]],
    drums: { tom: 'x-------x--x----', hat: '----x-------x---' },
    arp: '0-1-2-3-2-1-2-3-',
    bass: 'x-------x-------',
    mix: { ...CALM, drums: 0.4 },
  },
  // G major pentatonic, brisk
  forest: {
    bpm: 108,
    chords: [[43, 55, 59, 62], [40, 52, 55, 59], [48, 55, 60, 64], [50, 57, 62, 66]],
    melody: [[[0, 74, 3], [4, 79, 4], [8, 78, 2], [10, 76, 4]], [[0, 71, 6], [8, 74, 3], [12, 76, 4]], [[0, 79, 4], [4, 76, 4], [8, 74, 3], [12, 72, 4]], [[0, 74, 10]]],
    drums: { kick: 'x-----x-x-------', snare: '----x-------x---', hat: '--x---x---x---x-' },
    arp: '0-2-1-3-0-2-3-1-',
    bass: 'x--x--x-x-----x-',
    mix: { ...CALM, pluck: 0.14 },
  },
  // E minor, hollow and slow
  cavern: {
    bpm: 92,
    chords: [[40, 52, 59, 67], [36, 52, 55, 60], [45, 52, 57, 60], [47, 54, 59, 63]],
    melody: [[[0, 79, 4], [8, 78, 4]], [[0, 76, 10]], [[0, 72, 4], [4, 76, 4], [8, 81, 6]], [[0, 78, 12]]],
    drums: { tom: 'x---------x-----', hat: '------x-------x-' },
    arp: '3---1-2---3-1---',
    bass: 'x---------x-----',
    mix: { ...CALM, pad: 0.09, pluck: 0.15 },
  },
  // A dorian, flowing
  aqueduct: {
    bpm: 100,
    chords: [[45, 57, 60, 64], [50, 57, 62, 66], [43, 55, 59, 62], [40, 52, 56, 59]],
    melody: [[[0, 76, 4], [4, 81, 8]], [[0, 78, 4], [4, 74, 4], [8, 78, 6]], [[0, 79, 4], [4, 78, 2], [6, 74, 8]], [[0, 76, 12]]],
    drums: { kick: 'x-------x-x-----', snare: '------------x---', hat: 'x-x-x-x-x-x-x-x-' },
    arp: '0123210123212321',
    bass: 'x-----x-x-------',
    mix: { ...CALM, pluck: 0.09 },
  },
  // C minor, frosted march
  citadel: {
    bpm: 112,
    chords: [[48, 55, 60, 63], [44, 51, 56, 60], [46, 53, 58, 62], [43, 55, 59, 62]],
    melody: [[[0, 84, 2], [2, 82, 2], [4, 79, 6], [12, 75, 4]], [[0, 80, 6], [8, 79, 2], [10, 75, 4]], [[0, 77, 4], [4, 79, 4], [8, 82, 6]], [[0, 83, 8], [8, 79, 6]]],
    drums: { kick: 'x---x---x---x---', snare: '----x--x----x---', hat: 'x-x-x-x-x-x-x-x-' },
    arp: '3-2-1-2-3-2-0-2-',
    bass: 'x-x---x-x-x---x-',
    mix: CALM,
  },
  // D phrygian, driving
  inferno: {
    bpm: 128,
    chords: [[38, 50, 57, 62], [39, 51, 55, 58], [38, 50, 57, 62], [36, 48, 55, 60]],
    melody: [[[0, 74, 3], [4, 75, 3], [8, 77, 6]], [[0, 75, 4], [4, 74, 4], [8, 70, 6]], [[0, 74, 3], [4, 77, 3], [8, 81, 6]], [[0, 79, 4], [4, 75, 4], [8, 72, 6]]],
    drums: { kick: 'x--x--x-x--x--x-', snare: '----x-------x--x', hat: 'xxxxxxxxxxxxxxxx', tom: '--------------x-' },
    arp: '0-0-1-0-2-0-1-0-',
    bass: 'x-xxx-x-x-xxx-x-',
    mix: { ...CALM, pluck: 0.1, drums: 0.6 },
  },
  boss1: {
    bpm: 132,
    chords: [[36, 48, 55, 60], [37, 49, 56, 61], [36, 48, 55, 63], [34, 46, 53, 58]],
    melody: [[[0, 72, 6], [8, 75, 4], [12, 73, 4]], [[0, 73, 10]], [[0, 72, 4], [4, 75, 4], [8, 79, 6]], [[0, 77, 4], [4, 73, 8]]],
    drums: { kick: 'x---x---x---x-x-', snare: '----x-------x---', hat: 'x-x-x-x-x-x-x-x-', tom: 'x------x------x-' },
    arp: '0-1-0-2-0-1-0-3-',
    bass: 'x-x-x-xxx-x-x-xx',
    mix: { ...CALM, lead: 0.1, drums: 0.65 },
  },
  boss2: {
    bpm: 144,
    chords: [[38, 50, 57, 62], [39, 51, 58, 63], [41, 53, 56, 60], [36, 48, 52, 58]],
    melody: [[[0, 81, 3], [4, 80, 3], [8, 81, 2], [10, 77, 4]], [[0, 82, 6], [8, 79, 6]], [[0, 80, 4], [4, 77, 4], [8, 84, 6]], [[0, 82, 4], [4, 79, 4], [8, 76, 6]]],
    drums: { kick: 'x--x--x-x--x--x-', snare: '----x-------x-x-', hat: 'xxxxxxxxxxxxxxxx', tom: '--x---x---x---xx' },
    arp: '0213021302130213',
    bass: 'xxx-xxx-xxx-xxxx',
    mix: { ...CALM, pluck: 0.08, lead: 0.1, drums: 0.7 },
  },
  // The theme returns in D, broken into major: the Guardians answer
  boss3: {
    bpm: 152,
    chords: [[38, 50, 57, 65], [46, 53, 58, 62], [41, 53, 57, 60], [48, 55, 60, 64]],
    melody: [[[0, 74, 4], [4, 77, 2], [6, 81, 8]], [[0, 82, 4], [4, 81, 2], [6, 77, 8]], [[0, 76, 3], [4, 77, 3], [8, 81, 4], [12, 84, 4]], [[0, 86, 6], [6, 84, 2], [8, 79, 8]]],
    drums: { kick: 'x-x-x-x-x-x-x-x-', snare: '----x-------x-xx', hat: 'xxxxxxxxxxxxxxxx', tom: 'x-----x-----x---' },
    arp: '0123210301232103',
    bass: 'xxxxxxxxxxxxxxxx',
    mix: { ...CALM, pluck: 0.08, lead: 0.12, drums: 0.75 },
  },
  ending: {
    bpm: 76,
    chords: [[50, 57, 62, 66], [47, 54, 59, 62], [43, 55, 59, 62], [45, 52, 57, 61]],
    melody: [[[0, 74, 6], [6, 78, 2], [8, 81, 8]], [[0, 86, 6], [6, 85, 2], [8, 81, 8]], [[0, 83, 6], [8, 79, 4], [12, 78, 4]], [[0, 76, 14]]],
    drums: {},
    arp: '0-1-2-3-2-1-2-3-',
    bass: 'x---------------',
    mix: { ...CALM, pad: 0.1 },
  },
};

/** Notes that start on `step` (counted from the beginning of the piece). */
export function stepEvents(song: Song, step: number): StepEvent[] {
  const out: StepEvent[] = [];
  const bars = song.chords.length;
  const bar = Math.floor(step / 16);
  const pass = Math.floor(bar / bars);
  const s = step % 16;
  const chord = song.chords[bar % bars];
  const { mix } = song;

  if (s === 0) {
    for (const n of chord.slice(1)) out.push({ kind: 'note', voice: 'pad', midi: n, steps: 16, gain: mix.pad });
  }
  if (song.bass[s] === 'x') out.push({ kind: 'note', voice: 'bass', midi: chord[0], steps: 3, gain: mix.bass });
  const a = song.arp[s];
  if (a !== '-') out.push({ kind: 'note', voice: 'pluck', midi: chord[Number(a)] + 12, steps: 2, gain: mix.pluck });

  // Drums enter on the second pass; the melody sings on passes 2, 3 and rests on every fourth.
  const boss = song.bpm > 130;
  if (pass > 0 || boss) {
    for (const [drum, pattern] of Object.entries(song.drums) as Array<[Drum, string]>) {
      if (pattern[s] === 'x') out.push({ kind: 'drum', drum, gain: mix.drums * (drum === 'hat' ? 0.16 : drum === 'snare' ? 0.5 : 0.8) });
    }
  }
  if (pass % 4 !== 3 && (pass > 0 || boss || Object.keys(song.drums).length === 0 || song.bpm < 90)) {
    for (const [at, midi, len] of song.melody[bar % bars]) {
      if (at === s) out.push({ kind: 'note', voice: 'lead', midi, steps: len, gain: mix.lead });
    }
  }
  return out;
}
