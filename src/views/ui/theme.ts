import type Phaser from 'phaser';
import { GAME } from '@/config/game';
import type { CharacterId } from '@/types';

/**
 * UI / UX Design System Tokens (§5.1).
 * Single source of truth for palette, spacing, motion, and typography across every screen.
 */
export const UI_COLORS = {
  bgBase: 0x141228,
  bgBaseHex: '#141228',
  panel: 0x221d3f,
  panelHex: '#221d3f',
  panelElevated: 0x2d2654,
  panelBorder: 0x4c4480,
  crystalCyan: 0x5ee7ff,
  crystalCyanHex: '#5ee7ff',
  gold: 0xffd36b,
  goldHex: '#ffd36b',
  danger: 0xff5a6e,
  dangerHex: '#ff5a6e',
  success: 0x6ef2b8,
  successHex: '#6ef2b8',
  text: 0xf2efff,
  textHex: '#f2efff',
  muted: 0x9b94c9,
  mutedHex: '#9b94c9',
  guardian: {
    arin: 0x5ee7ff,
    aqua: 0x3fa9ff,
    frost: 0xbfefff,
    ember: 0xff7a2f,
  } satisfies Record<CharacterId, number>,
  guardianHex: {
    arin: '#5ee7ff',
    aqua: '#3fa9ff',
    frost: '#bfefff',
    ember: '#ff7a2f',
  } satisfies Record<CharacterId, string>,
} as const;

export const UI_SPACE = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const UI_MOTION = {
  fast: 120,
  base: 220,
  slow: 400,
  transitionMax: 320,
  popEase: 'Back.easeOut',
  loopEase: 'Sine.easeInOut',
} as const;

export const UI_TEXT = {
  title: {
    fontFamily: GAME.DISPLAY_FONT,
    fontSize: '64px',
    fontStyle: 'bold',
    color: UI_COLORS.textHex,
    stroke: '#0d0b1c',
    strokeThickness: 9,
  },
  heading: {
    fontFamily: GAME.DISPLAY_FONT,
    fontSize: '34px',
    fontStyle: 'bold',
    color: UI_COLORS.textHex,
    stroke: '#0d0b1c',
    strokeThickness: 6,
  },
  subheading: {
    fontFamily: GAME.FONT,
    fontSize: '18px',
    fontStyle: 'bold',
    color: UI_COLORS.crystalCyanHex,
  },
  body: {
    fontFamily: GAME.FONT,
    fontSize: '16px',
    color: UI_COLORS.textHex,
    lineSpacing: 6,
  },
  caption: {
    fontFamily: GAME.MONO,
    fontSize: '12px',
    color: UI_COLORS.mutedHex,
  },
} as const;

/** Engraved-metal finish for display headings: gold-to-ice gradient, dark rim and a soft glow. */
export function paintMetalText(
  text: Phaser.GameObjects.Text,
  stops: readonly string[] = ['#ffffff', '#fff1c4', '#f2b84b', '#fff6d8', '#b9782c'],
): Phaser.GameObjects.Text {
  const g = text.context.createLinearGradient(0, text.height * 0.12, 0, text.height * 0.88);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return text.setFill(g).setStroke('#150b22', 7).setShadow(0, 4, '#05030c', 10, true, false);
}
