import type Phaser from 'phaser';
import type { ElementType } from '@/types';

/**
 * Contract implemented by every element-gated puzzle object, hazard, or boss (§7).
 *
 * When hit by a Guardian's ability:
 *  - If `acceptedElements` includes `element`, `onElement` executes the effect and returns `true`.
 *  - Otherwise the caller triggers a clear "no effect" fizzle puff and sound — never silence.
 */
export interface ElementReactive {
  readonly isElementReactive: true;
  readonly acceptedElements: readonly ElementType[];
  readonly x: number;
  readonly y: number;
  readonly active: boolean;
  /** Large targets expose their body so abilities can hit any part of them. */
  reactBounds?(): Phaser.Geom.Rectangle;
  onElement(element: ElementType, source: { x: number; y: number }): boolean;
}

export function isElementReactive(obj: unknown): obj is ElementReactive {
  return Boolean(
    obj &&
      typeof obj === 'object' &&
      (obj as Partial<ElementReactive>).isElementReactive === true &&
      typeof (obj as Partial<ElementReactive>).onElement === 'function',
  );
}
