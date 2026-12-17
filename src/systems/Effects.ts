import Phaser from 'phaser';
import { CLIP_FRAMES } from '@/art/rig';
import { DEPTH, GAME } from '@/config/game';
import { HERO_ORIGIN_Y } from '@/content/player';
import { TEX } from '@/core/textures';
import { save } from '@/systems/SaveManager';
import type { CharacterId } from '@/types';

const ADD = Phaser.BlendModes.ADD;

/** One-shot combat and reward visuals. Everything cleans itself up; reduced motion mutes it. */
export class Effects {
  constructor(private readonly scene: Phaser.Scene) {}

  private get muted(): boolean {
    return save.settings.reducedMotion;
  }

  burst(x: number, y: number, tint: number, quantity: number, texture: string): void {
    if (this.muted) return;
    const shards = texture === TEX.fxShard;
    const emitter = this.scene.add.particles(x, y, texture, {
      speed: { min: 60, max: shards ? 300 : 210 },
      angle: { min: 180, max: 360 },
      lifespan: { min: 260, max: shards ? 620 : 420 },
      gravityY: shards ? 760 : 420,
      rotate: shards ? { min: 0, max: 360 } : 0,
      scale: { start: shards ? 1 : 1.1, end: 0 },
      alpha: { start: 1, end: shards ? 0.6 : 0 },
      tint,
      blendMode: shards ? Phaser.BlendModes.NORMAL : ADD,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(Math.min(24, quantity));
    this.scene.time.delayedCall(700, () => emitter.destroy());

    const flash = this.scene.add
      .image(x, y, TEX.glow)
      .setTint(tint)
      .setBlendMode(ADD)
      .setScale(0.35 + quantity * 0.035)
      .setDepth(DEPTH.effects - 1);
    this.scene.tweens.add({ targets: flash, alpha: 0, scale: flash.scale * 1.5, duration: 180, onComplete: () => flash.destroy() });
  }

  ring(x: number, y: number, tint: number, from: number, to: number, ms: number): void {
    if (this.muted) return;
    const closing = to < from;
    const ring = this.scene.add
      .image(x, y, TEX.fxRing)
      .setTint(tint)
      .setBlendMode(ADD)
      .setScale(from)
      .setAlpha(closing ? 0.15 : 0.95)
      .setDepth(DEPTH.effects);
    this.scene.tweens.add({
      targets: ring,
      scale: to,
      alpha: closing ? 1 : 0,
      duration: ms,
      ease: closing ? 'Sine.easeIn' : 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  slash(x: number, y: number, facing: number, step: number, tint: number, size: number): void {
    const base = step === 2 ? -0.5 : 0.35;
    const arc = this.scene.add
      .image(x + facing * 12 * size, y, TEX.fxSlash)
      .setTint(tint)
      .setBlendMode(ADD)
      .setFlipX(facing < 0)
      .setFlipY(step === 2)
      .setRotation(facing * (step === 2 ? 0.9 : -0.9))
      .setScale(0.62 * size)
      .setDepth(DEPTH.effects);
    const core = this.scene.add
      .image(arc.x, y, TEX.fxSlash)
      .setFlipX(facing < 0)
      .setFlipY(step === 2)
      .setRotation(arc.rotation)
      .setScale(0.54 * size)
      .setAlpha(0.9)
      .setDepth(DEPTH.effects + 1);
    this.scene.tweens.add({
      targets: [arc, core],
      rotation: facing * base,
      scale: 0.8 * size,
      duration: 110,
      ease: 'Cubic.easeOut',
    });
    this.scene.tweens.add({
      targets: [arc, core],
      alpha: 0,
      duration: 110,
      delay: 70,
      onComplete: () => {
        arc.destroy();
        core.destroy();
      },
    });
  }

  dash(x: number, y: number, dx: number, dy: number, tint: number): void {
    if (this.muted) return;
    this.ring(x, y, tint, 0.15, 1, 240);
    for (let i = -2; i <= 2; i++) {
      const streak = this.scene.add
        .image(x - dy * i * 8 - dx * 10, y + dx * i * 8 - dy * 10, TEX.fxStreak)
        .setRotation(Math.atan2(dy, dx))
        .setTint(i % 2 ? 0xffffff : tint)
        .setBlendMode(ADD)
        .setScale(1.1 - Math.abs(i) * 0.16, 1)
        .setDepth(DEPTH.player - 1);
      this.scene.tweens.add({
        targets: streak,
        x: streak.x - dx * 46,
        y: streak.y - dy * 46,
        scaleX: 0.1,
        alpha: 0,
        duration: 240 + Math.abs(i) * 30,
        onComplete: () => streak.destroy(),
      });
    }
  }

  /** Cross-shaped spark where blade meets body. */
  impact(x: number, y: number, tint: number): void {
    if (this.muted) return;
    for (const r of [0.5, -0.7]) {
      const s = this.scene.add
        .image(x, y, TEX.fxStreak)
        .setRotation(r)
        .setTint(tint)
        .setBlendMode(ADD)
        .setScale(0.5, 2.4)
        .setDepth(DEPTH.effects + 1);
      this.scene.tweens.add({ targets: s, scaleX: 1.8, scaleY: 0.2, alpha: 0, duration: 170, ease: 'Cubic.easeOut', onComplete: () => s.destroy() });
    }
  }

  floatText(x: number, y: number, label: string, color: string, size = 16): void {
    const t = this.scene.add
      .text(x, y, label, {
        fontFamily: GAME.FONT,
        fontSize: `${size}px`,
        fontStyle: 'bold',
        color,
        stroke: '#0a0714',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects + 2);
    this.scene.tweens.add({ targets: t, y: y - 30, duration: 620, ease: 'Cubic.easeOut' });
    this.scene.tweens.add({ targets: t, alpha: 0, duration: 220, delay: 420, onComplete: () => t.destroy() });
  }

  /** A called Guardian flashes in beside Umbra, acts and fades. */
  assist(guardian: Exclude<CharacterId, 'arin'>, tint: number, x: number, y: number, facing: number): void {
    const hero = this.scene.add
      .sprite(x, y, `hero-${guardian}`, CLIP_FRAMES.heroic[0])
      .setOrigin(0.5, HERO_ORIGIN_Y)
      .setFlipX(facing < 0)
      .setScale(1.25)
      .setAlpha(0)
      .setDepth(DEPTH.player + 1);
    const light = this.scene.add.image(x, y - 14, TEX.glow).setTint(tint).setBlendMode(ADD).setScale(2.4).setAlpha(0).setDepth(DEPTH.player);
    this.ring(x, y - 12, tint, 0.2, 1.7, 360);
    this.scene.tweens.add({ targets: [hero, light], alpha: 1, duration: 110 });
    hero.play(`${guardian}-strike2`);
    this.scene.tweens.add({
      targets: [hero, light],
      alpha: 0,
      duration: 320,
      delay: 620,
      onComplete: () => {
        hero.destroy();
        light.destroy();
      },
    });
  }
}
