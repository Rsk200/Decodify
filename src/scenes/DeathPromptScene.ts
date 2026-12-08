import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { STARTING_LIVES } from '@/models/lifeModel';
import { input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { Panel } from '@/views/ui/components/Panel';
import { UI_COLORS } from '@/views/ui/theme';
import type { GameScene } from '@/scenes/GameScene';

export interface DeathPromptData {
  outOfHearts: boolean;
  lives: number;
  checkpointIndex: number;
  totalCheckpoints: number;
}

/**
 * Death Prompt Overlay (`SCENES.DEATH`):
 * Shown after every death (when Settings → On Death is ASK). The player chooses
 * to respawn at the last lit Checkpoint Shrine or restart the stage from the beginning.
 */
export class DeathPromptScene extends Phaser.Scene {
  private buttons: Button[] = [];
  private focusIdx = 0;
  private resolved = false;
  private outOfHearts = false;
  private padArmedAt = 0;

  constructor() {
    super(SCENES.DEATH);
  }

  create(data: DeathPromptData): void {
    this.buttons = [];
    this.focusIdx = 0;
    this.resolved = false;
    this.outOfHearts = Boolean(data?.outOfHearts);
    this.padArmedAt = this.time.now + 450;
    input.clearTransient();

    const cx = GAME.WIDTH / 2;
    const cy = GAME.HEIGHT / 2;
    const reduced = save.settings.reducedMotion;
    const hasCheckpoint = (data?.checkpointIndex ?? -1) >= 0;

    // Dim + red vignette
    const dim = this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x07050f, 0.72)
      .setOrigin(0)
      .setDepth(DEPTH.overlay - 2);
    const vignette = this.add.graphics().setDepth(DEPTH.overlay - 1.5);
    const red = UI_COLORS.danger;
    const e = 120;
    vignette.fillGradientStyle(red, red, red, red, 0.28, 0.28, 0, 0);
    vignette.fillRect(0, 0, GAME.WIDTH, e);
    vignette.fillGradientStyle(red, red, red, red, 0, 0, 0.28, 0.28);
    vignette.fillRect(0, GAME.HEIGHT - e, GAME.WIDTH, e);
    vignette.fillGradientStyle(red, red, red, red, 0.22, 0, 0.22, 0);
    vignette.fillRect(0, 0, e, GAME.HEIGHT);
    vignette.fillGradientStyle(red, red, red, red, 0, 0.22, 0, 0.22);
    vignette.fillRect(GAME.WIDTH - e, 0, e, GAME.HEIGHT);

    const panel = new Panel(this, cx, cy, 440, 330, {
      accent: UI_COLORS.danger,
      depth: DEPTH.overlay - 1,
    });

    const title = this.add
      .text(cx, cy - 128, this.outOfHearts ? 'OUT OF HEARTS' : 'YOU FELL!', {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: UI_COLORS.dangerHex,
        stroke: '#0b0917',
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay)
      .setShadow(0, 4, '#000000aa', 10);

    const livesText = this.outOfHearts
      ? `Respawning refills your hearts to ${STARTING_LIVES}.`
      : `${'♥ '.repeat(Math.max(0, data.lives)).trim()}   ${data.lives} heart${data.lives === 1 ? '' : 's'} left`;
    this.add
      .text(cx, cy - 88, livesText, {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        color: this.outOfHearts ? UI_COLORS.mutedHex : '#ff8a9a',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const cpLabel = hasCheckpoint
      ? `Respawn at Checkpoint ${data.checkpointIndex + 1}/${data.totalCheckpoints}`
      : 'Respawn · Keep Crystals';

    const items: Array<{ label: string; primary?: boolean; accent?: number; action: () => void }> = [
      { label: cpLabel, primary: true, accent: UI_COLORS.crystalCyan, action: () => this.choose('checkpoint') },
      { label: 'Restart Stage from Beginning', action: () => this.choose('restart') },
      { label: 'World Map', action: () => this.choose('map') },
    ];

    items.forEach((item, idx) => {
      const btn = new Button(this, cx, cy - 32 + idx * 56, item.label, {
        width: 320,
        height: 44,
        primary: item.primary,
        accent: item.accent,
        onClick: item.action,
      });
      btn.setDepth(DEPTH.overlay + 1);
      this.buttons.push(btn);
    });

    this.add
      .text(cx, cy + 142, 'ENTER / C  checkpoint   ·   R  restart   ·   ESC  map\nTip: Settings → On Death can auto-pick next time', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: UI_COLORS.mutedHex,
        align: 'center',
        lineSpacing: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.setFocus(0, true);

    // Entrance animation
    if (!reduced) {
      dim.setAlpha(0);
      this.tweens.add({ targets: dim, alpha: 1, duration: 200 });
      const pop = [panel, title, ...this.buttons];
      pop.forEach((o, i) => {
        const go = o as unknown as { y: number; alpha: number };
        const baseY = go.y;
        go.y = baseY + 18;
        go.alpha = 0;
        this.tweens.add({
          targets: o,
          y: baseY,
          alpha: 1,
          duration: 260,
          delay: i * 45,
          ease: 'Back.easeOut',
        });
      });
      this.tweens.add({
        targets: title,
        scale: { from: 1.06, to: 1 },
        duration: 700,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const kb = this.input.keyboard;
    kb?.on('keydown-UP', () => this.setFocus(this.focusIdx - 1));
    kb?.on('keydown-W', () => this.setFocus(this.focusIdx - 1));
    kb?.on('keydown-DOWN', () => this.setFocus(this.focusIdx + 1));
    kb?.on('keydown-S', () => this.setFocus(this.focusIdx + 1));
    kb?.on('keydown-ENTER', () => this.buttons[this.focusIdx]?.trigger());
    kb?.on('keydown-SPACE', () => this.buttons[this.focusIdx]?.trigger());
    kb?.on('keydown-C', () => this.choose('checkpoint'));
    kb?.on('keydown-R', () => this.choose('restart'));
    kb?.on('keydown-B', () => this.choose('restart'));
    kb?.on('keydown-ESC', () => this.choose('map'));
  }

  override update(time: number): void {
    // Gamepad: A = focused option, Y/X = restart, B = map (armed after a short delay)
    if (time < this.padArmedAt) return;
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pad = navigator.getGamepads()[0];
    if (!pad) return;
    if (pad.buttons[0]?.pressed) this.buttons[this.focusIdx]?.trigger();
    else if (pad.buttons[3]?.pressed || pad.buttons[2]?.pressed) this.choose('restart');
    else if (pad.buttons[1]?.pressed) this.choose('map');
  }

  private setFocus(idx: number, silent = false): void {
    if (this.buttons.length === 0) return;
    this.focusIdx = (idx + this.buttons.length) % this.buttons.length;
    this.buttons.forEach((b, i) => b.setFocused(i === this.focusIdx));
    if (!silent) audio.playSfx('ui-hover');
  }

  private choose(choice: 'checkpoint' | 'restart' | 'map'): void {
    if (this.resolved) return;
    this.resolved = true;
    audio.playSfx(choice === 'map' ? 'ui-back' : 'ui-confirm');

    const game = this.scene.get(SCENES.GAME) as GameScene;
    this.scene.stop();
    this.scene.resume(SCENES.GAME);

    if (choice === 'checkpoint') game.respawnFromCheckpoint(this.outOfHearts);
    else if (choice === 'restart') game.restartFromBeginning();
    else game.quitToWorldMap();
  }
}
