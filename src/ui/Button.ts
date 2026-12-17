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
 * Chamfered metal plate with gem studs, a lit upper facet, glowing hover/focus halo,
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
        fontSize: `${Math.round(Math.min(20, this.btnH * 0.46))}px`,
        fontStyle: 'bold',
        color: this.isDisabled ? UI_COLORS.mutedHex : UI_COLORS.textHex,
      })
      .setOrigin(0.5)
      .setShadow(0, 1, '#000000', 4);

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

  /** Plate outline with pointed ends, the shared silhouette of every control. */
  private plate(grow: number): Phaser.Math.Vector2[] {
    const x = this.btnW / 2 + grow;
    const y = this.btnH / 2 + grow;
    const c = y * 0.62;
    return [
      [-x + c, -y], [x - c, -y], [x, 0], [x - c, y], [-x + c, y], [-x, 0],
    ].map(([px, py]) => new Phaser.Math.Vector2(px, py));
  }

  private redraw(): void {
    const active = !this.isDisabled && (this.isHovered || this.isFocused);
    const w = this.btnW;
    const h = this.btnH;
    const g = this.bg;
    g.clear();

    g.fillStyle(0x000000, 0.45).fillPoints(
      this.plate(0).map((p) => new Phaser.Math.Vector2(p.x, p.y + 4)),
      true,
    );
    const base = this.isDisabled ? 0x12101f : this.isPrimary ? 0x12405c : 0x14122a;
    const lit = this.isDisabled ? 0x181628 : active ? (this.isPrimary ? 0x2383a8 : 0x3a3068) : this.isPrimary ? 0x1b5f80 : 0x211d40;
    g.fillStyle(base, 0.96).fillPoints(this.plate(0), true);
    // Upper facet catches the light
    const x = w / 2;
    const c = (h / 2) * 0.62;
    g.fillStyle(lit, 0.95).fillPoints(
      [
        new Phaser.Math.Vector2(-x + c, -h / 2),
        new Phaser.Math.Vector2(x - c, -h / 2),
        new Phaser.Math.Vector2(x, 0),
        new Phaser.Math.Vector2(-x, 0),
      ],
      true,
    );
    const edge = active ? 0xffe9a6 : this.isPrimary ? this.accentColor : 0x8a6a3c;
    g.lineStyle(active ? 2 : 1.4, edge, this.isDisabled ? 0.3 : 1).strokePoints(this.plate(0), true);
    g.lineStyle(1, edge, this.isDisabled ? 0.1 : 0.28).strokePoints(this.plate(-4), true);

    // Gem studs at both tips
    if (!this.isDisabled && (active || this.isPrimary)) {
      for (const s of [-1, 1]) {
        const gx = s * (x - 1);
        g.fillStyle(active ? 0xffe9a6 : this.accentColor, 1).fillPoints(
          [
            new Phaser.Math.Vector2(gx, -6),
            new Phaser.Math.Vector2(gx + 4.5, 0),
            new Phaser.Math.Vector2(gx, 6),
            new Phaser.Math.Vector2(gx - 4.5, 0),
          ],
          true,
        );
        g.fillStyle(0xffffff, 0.85).fillTriangle(gx, -6, gx + 4.5, 0, gx, 0);
      }
    }

    this.glow.clear();
    for (const [grow, alpha] of [[12, 0.06], [7, 0.1], [3, 0.16]] as const) {
      this.glow
        .fillStyle(active ? UI_COLORS.gold : this.accentColor, alpha)
        .fillPoints(this.plate(grow), true);
    }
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
