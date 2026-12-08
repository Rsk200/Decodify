import type { CharacterId } from '@/types';

/**
 * Fixed story canon (§3):
 * Every line is <= 90 characters, and every conversation is <= 6 lines.
 */

export interface StoryPanel {
  id: string;
  speaker: string;
  title: string;
  accent: number;
  artTheme: 'core' | 'betrayal' | 'shatter' | 'arin' | 'call';
  text: string;
}

export interface DialogueLine {
  speaker: string;
  portrait: CharacterId | 'lumen' | 'umbra' | 'pip';
  emotion?: 'calm' | 'bright' | 'fierce' | 'grim';
  text: string;
}

export const PROLOGUE_PANELS: readonly StoryPanel[] = [
  {
    id: 'p1',
    speaker: 'Elder Lumen',
    title: 'THE CRYSTAL CORE',
    accent: 0x5ee7ff,
    artTheme: 'core',
    text: 'Long ago, five Guardians shared one Crystal Core: Water, Ice, Fire, Crystal, Shadow.',
  },
  {
    id: 'p2',
    speaker: 'Elder Lumen',
    title: 'UMBRA’S HUNGER',
    accent: 0xff5a6e,
    artTheme: 'betrayal',
    text: 'Umbra, Guardian of Shadow, craved the whole light and struck the Core in secret.',
  },
  {
    id: 'p3',
    speaker: 'Elder Lumen',
    title: 'FIVE SILENT REALMS',
    accent: 0x9b94c9,
    artTheme: 'shatter',
    text: 'Shards scattered across forest, cavern, aqueduct and peak. The Dark King rose.',
  },
  {
    id: 'p4',
    speaker: 'Elder Lumen',
    title: 'AN ORDINARY STEP',
    accent: 0xffd36b,
    artTheme: 'arin',
    text: 'Then young Arin—blessed with no element at all—found a warm shard in the moss.',
  },
  {
    id: 'p5',
    speaker: 'Elder Lumen',
    title: 'RISE OF THE LOST KINGDOM',
    accent: 0x5ee7ff,
    artTheme: 'call',
    text: 'Free the captive Guardians, mend the Core, and wake the fifth seat once betrayed.',
  },
];

export const UNLOCK_DIALOGUES: Record<Exclude<CharacterId, 'arin'>, DialogueLine[]> = {
  aqua: [
    {
      speaker: 'Aqua',
      portrait: 'aqua',
      emotion: 'bright',
      text: 'Phew! Ten more years in that prism and my fins would have wrinkled.',
    },
    {
      speaker: 'Arin',
      portrait: 'arin',
      emotion: 'calm',
      text: 'Your shard hummed until the crystal bars cracked. Are you hurt?',
    },
    {
      speaker: 'Aqua',
      portrait: 'aqua',
      emotion: 'bright',
      text: 'Hurt? The river remembers how to dance! Come—Frost is frozen downstream.',
    },
    {
      speaker: 'Aqua',
      portrait: 'aqua',
      emotion: 'calm',
      text: 'Call my Tide Pulse with E and wrap a Bubble Shield with Q!',
    },
  ],
  frost: [
    {
      speaker: 'Frost',
      portrait: 'frost',
      emotion: 'calm',
      text: 'A Flood pulse? Unsubtle, Aqua… yet undeniably effective.',
    },
    {
      speaker: 'Aqua',
      portrait: 'aqua',
      emotion: 'bright',
      text: 'You can thank Arin too! Umbra locked Ember inside the high citadel.',
    },
    {
      speaker: 'Frost',
      portrait: 'frost',
      emotion: 'fierce',
      text: 'Then let us make steps out of our hazards. Precision beats brute force.',
    },
    {
      speaker: 'Frost',
      portrait: 'frost',
      emotion: 'calm',
      text: 'Press E for Freeze Ray to halt saws or falls, and Q to conjure Ice Blocks.',
    },
  ],
  ember: [
    {
      speaker: 'Ember',
      portrait: 'ember',
      emotion: 'fierce',
      text: 'Ha! Eternal ice? Please—I was two sparks from melting it myself!',
    },
    {
      speaker: 'Frost',
      portrait: 'frost',
      emotion: 'calm',
      text: 'Of course you were. Save that temper for Umbra’s obsidian gates.',
    },
    {
      speaker: 'Ember',
      portrait: 'ember',
      emotion: 'bright',
      text: 'Watch me, kid! That shard on your cloak burns brighter than mine.',
    },
    {
      speaker: 'Ember',
      portrait: 'ember',
      emotion: 'fierce',
      text: 'E launches Fire Blast, Q sparks Heat Aura on lava crust, Shift Flame-Dashes!',
    },
  ],
};

export const BOSS_INTRO_LINES: readonly DialogueLine[] = [
  {
    speaker: 'Umbra',
    portrait: 'umbra',
    emotion: 'grim',
    text: 'Four broken lanterns marching into night… and a powerless stray in front?',
  },
  {
    speaker: 'Ember',
    portrait: 'ember',
    emotion: 'fierce',
    text: 'Count again, traitor. Every shard you shattered chose to follow Arin!',
  },
  {
    speaker: 'Umbra',
    portrait: 'umbra',
    emotion: 'grim',
    text: 'Then shatter with them! Kneel before the Dark King!',
  },
];

export const REUNION_EPILOGUE_LINES: readonly DialogueLine[] = [
  {
    speaker: 'Aqua',
    portrait: 'aqua',
    emotion: 'bright',
    text: 'Look at the aqueducts—silver water is singing through the arches again!',
  },
  {
    speaker: 'Frost',
    portrait: 'frost',
    emotion: 'calm',
    text: 'The blizzards rest. And the Crystal Core has chosen its fifth keeper well.',
  },
  {
    speaker: 'Ember',
    portrait: 'ember',
    emotion: 'bright',
    text: 'Crystal Guardian Arin! Has a nice ring to it—don’t let it go to your head!',
  },
  {
    speaker: 'Arin',
    portrait: 'arin',
    emotion: 'bright',
    text: 'Five seats, four friends, and one kingdom waking up together.',
  },
];

export const CHAPTER_TWO_TEASER_LINES: readonly string[] = [
  'In the ash below the throne, Umbra’s iron crown splits in two…',
  'A thin wisp of living shadow slips past the border into a sixth, uncharted fog.',
  '"The Core was never the only one."',
];

export const WORLD_MAP_CH2_WHISPER: readonly string[] = [
  'Beyond the volcano lies a sixth horizon veiled in silver mist.',
  'Ancient spires stir where Umbra’s escaped shadow fled.',
  'Sealed… for now. Chapter Two awaits beyond the fog.',
];
