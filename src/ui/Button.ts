import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { audio } from '@/views/audio/AudioView';
import { UI_COLORS, UI_MOTION } from '@/views/ui/theme';

export interface ButtonOptions {
  width?: number;
  height?: number;
  primary?: boolean;
  disabled?: boolean;
  accent?: number;
  onClick: () => void;
}

/**
 * Design-System Button (`src/ui/Button.ts`):
 * Supports idle, hover, keyboard/gamepad focus ring, pressed, and disabled states
 * with crystal-framed corners and synthesized UI audio feedback (§5.2).
 */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private focusRing: Phaser.GameObjects.Rectangle;
  private labelText: Phaser.GameObjects.Text;
  private isPrimary: boolean;
  private isDisabled: boolean;
  private isFocused = false;
  private accentColor: number;
  private action: () => void;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, options: ButtonOptions) {
    super(scene, x, y);

    const width = options.width ?? 268;
    const height = options.height ?? 44;
    this.isPrimary = Boolean(options.primary);
    this.isDisabled = Boolean(options.disabled);
    this.accentColor = options.accent ?? UI_COLORS.crystalCyan;
    this.action = options.onClick;

    this.focusRing = scene.add
      .rectangle(0, 0, width + 8, height + 8, 0x000000, 0)
      .setStrokeStyle(2, UI_COLORS.gold, 0);

    const baseFill = this.isDisabled
      ? 0x1a1730
      : this.isPrimary
        ? 0x264b6e
        : UI_COLORS.panel;
    this.bg = scene.add.rectangle(0, 0, width, height, baseFill, 0.96).setOrigin(0.5);
    this.bg.setStrokeStyle(
      2,
      this.isPrimary ? this.accentColor : UI_COLORS.panelBorder,
      this.isDisabled ? 0.3 : 0.85,
    );

    this.labelText = scene.add
      .text(0, 0, label, {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: this.isDisabled ? UI_COLORS.mutedHex : UI_COLORS.textHex,
      })
      .setOrigin(0.5);

    this.add([this.focusRing, this.bg, this.labelText]);
    this.setSize(width, height);
    this.setScrollFactor(0);
    this.setDepth(DEPTH.overlay);

    if (!this.isDisabled) {
      this.setInteractive({ useHandCursor: true });

      this.on('pointerover', () => {
        audio.playSfx('ui-hover');
        this.applyVisualState(true);
      });

      this.on('pointerout', () => {
        this.applyVisualState(false);
      });

      this.on('pointerdown', () => {
        this.setScale(0.97);
      });

      this.on('pointerup', () => {
        this.setScale(1);
        this.trigger();
      });
    }

    scene.add.existing(this);
  }

  setFocused(focused: boolean): this {
    this.isFocused = focused;
    this.focusRing.setStrokeStyle(2, UI_COLORS.gold, focused ? 0.95 : 0);
    this.applyVisualState(focused);
    return this;
  }

  setLabel(text: string): this {
    this.labelText.setText(text);
    return this;
  }

  trigger(): void {
    if (this.isDisabled) return;
    audio.playSfx('ui-confirm');
    this.scene.tweens.add({
      targets: this,
      scale: { from: 0.96, to: 1 },
      duration: UI_MOTION.fast,
    });
    this.action();
  }

  private applyVisualState(highlighted: boolean): void {
    if (this.isDisabled) return;
    const active = highlighted || this.isFocused;
    const fill = this.isPrimary
      ? active
        ? 0x316694
        : 0x264b6e
      : active
        ? UI_COLORS.panelElevated
        : UI_COLORS.panel;
    this.bg.setFillStyle(fill, 0.98);
    this.bg.setStrokeStyle(
      2,
      active ? UI_COLORS.gold : this.isPrimary ? this.accentColor : UI_COLORS.panelBorder,
      active ? 1 : 0.85,
    );
  }
}
