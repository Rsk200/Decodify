import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { save } from '@/systems/SaveManager';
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
 * Rounded crystal button with drop shadow, glossy top sheen, glowing hover/focus halo,
 * pressed and disabled states, and synthesized UI audio feedback (§5.2).
 */
export class Button extends Phaser.GameObjects.Container {
  private glow: Phaser.GameObjects.Graphics;
  private bg: Phaser.GameObjects.Graphics;
  private labelText: Phaser.GameObjects.Text;
  private isPrimary: boolean;
  private isDisabled: boolean;
  private isFocused = false;
  private isHovered = false;
  private accentColor: number;
  private action: () => void;
  private btnW: number;
  private btnH: number;
  private glowTween?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, options: ButtonOptions) {
    super(scene, x, y);

    this.btnW = options.width ?? 268;
    this.btnH = options.height ?? 44;
    this.isPrimary = Boolean(options.primary);
    this.isDisabled = Boolean(options.disabled);
    this.accentColor = options.accent ?? UI_COLORS.crystalCyan;
    this.action = options.onClick;

    this.glow = scene.add.graphics().setAlpha(0);
    this.bg = scene.add.graphics();

    this.labelText = scene.add
      .text(0, 0, label, {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: this.isDisabled ? UI_COLORS.mutedHex : UI_COLORS.textHex,
      })
      .setOrigin(0.5)
      .setShadow(0, 2, '#00000099', 3);

    this.add([this.glow, this.bg, this.labelText]);
    this.setSize(this.btnW, this.btnH);
    this.setScrollFactor(0);
    this.setDepth(DEPTH.overlay);
    this.redraw();

    if (!this.isDisabled) {
      this.setInteractive({ useHandCursor: true });

      this.on('pointerover', () => {
        audio.playSfx('ui-hover');
        this.isHovered = true;
        this.redraw();
      });

      this.on('pointerout', () => {
        this.isHovered = false;
        this.setScale(1);
        this.redraw();
      });

      this.on('pointerdown', () => {
        this.setScale(0.96);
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
    this.redraw();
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
      scale: { from: 0.94, to: 1 },
      duration: UI_MOTION.fast,
      ease: 'Back.easeOut',
    });
    this.action();
  }

  private redraw(): void {
    const w = this.btnW;
    const h = this.btnH;
    const r = Math.min(14, h / 2);
    const active = !this.isDisabled && (this.isHovered || this.isFocused);
    const g = this.bg;
    g.clear();

    // Drop shadow
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(-w / 2 + 2, -h / 2 + 4, w, h, r);

    // Body (vertical gradient)
    let top: number;
    let bottom: number;
    if (this.isDisabled) {
      top = 0x1f1b38;
      bottom = 0x16132b;
    } else if (this.isPrimary) {
      top = active ? 0x3a86b8 : 0x2f6d99;
      bottom = active ? 0x1f4c7a : 0x1b3d62;
    } else {
      top = active ? 0x3a3270 : UI_COLORS.panelElevated;
      bottom = active ? 0x2a2456 : UI_COLORS.panel;
    }
    g.fillStyle(bottom, 0.98);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, r);
    g.fillStyle(top, 0.98);
    g.fillRoundedRect(-w / 2, -h / 2, w, h * 0.62, { tl: r, tr: r, bl: 6, br: 6 });

    // Glossy top sheen
    if (!this.isDisabled) {
      g.fillStyle(0xffffff, active ? 0.16 : 0.09);
      g.fillRoundedRect(-w / 2 + 4, -h / 2 + 3, w - 8, h * 0.42, {
        tl: r - 3,
        tr: r - 3,
        bl: 4,
        br: 4,
      });
    }

    // Border
    const border = active
      ? UI_COLORS.gold
      : this.isPrimary
        ? this.accentColor
        : UI_COLORS.panelBorder;
    g.lineStyle(2, border, this.isDisabled ? 0.3 : active ? 1 : 0.85);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, r);

    // Crystal facets on primary buttons
    if (this.isPrimary && !this.isDisabled) {
      g.fillStyle(active ? UI_COLORS.gold : this.accentColor, 0.95);
      g.fillTriangle(-w / 2 + 12, 0, -w / 2 + 17, -5, -w / 2 + 22, 0);
      g.fillTriangle(-w / 2 + 12, 0, -w / 2 + 17, 5, -w / 2 + 22, 0);
      g.fillTriangle(w / 2 - 22, 0, w / 2 - 17, -5, w / 2 - 12, 0);
      g.fillTriangle(w / 2 - 22, 0, w / 2 - 17, 5, w / 2 - 12, 0);
    }

    // Outer glow halo (hover / focus)
    this.glow.clear();
    this.glow.fillStyle(active ? UI_COLORS.gold : this.accentColor, 0.22);
    this.glow.fillRoundedRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, r + 6);
    this.glowTween?.stop();
    this.glowTween = undefined;
    if (active) {
      this.glow.setAlpha(1);
      if (!save.settings.reducedMotion && this.scene?.tweens) {
        this.glowTween = this.scene.tweens.add({
          targets: this.glow,
          alpha: 0.45,
          duration: 700,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    } else {
      this.glow.setAlpha(this.isPrimary && !this.isDisabled ? 0.35 : 0);
    }
  }

  override destroy(fromScene?: boolean): void {
    this.glowTween?.stop();
    this.glowTween = undefined;
    super.destroy(fromScene);
  }
}
