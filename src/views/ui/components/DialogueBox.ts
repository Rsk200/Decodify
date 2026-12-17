import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { bus } from '@/core/EventBus';
import type { DialogueLine } from '@/models/dialogue';
import { heroLook, portraitTexture } from '@/core/heroLook';
import { save } from '@/systems/SaveManager';
import { audio } from '@/views/audio/AudioView';
import { Panel } from '@/views/ui/components/Panel';
import { UI_COLORS } from '@/views/ui/theme';

/**
 * Typewriter DialogueBox (`src/views/ui/components/DialogueBox.ts` — §5.2 & §3).
 *
 * Features:
 *  - Portrait icon, speaker nameplate, emotion tint, "▼" continue indicator
 *  - Typewriter effect respecting `save.settings.textSpeed` (`normal` / `fast` / `instant`)
 *  - Press Space/Enter/Click once to finish typing line, again to advance
 *  - Hold `Esc` for 0.6 s with radial skip ring to skip the entire sequence cleanly
 *  - Optional `✦` AI badge when a line is enhanced by the AI service (§15)
 */
export class DialogueBox extends Phaser.GameObjects.Container {
  private lines: DialogueLine[] = [];
  private index = 0;
  private charIndex = 0;
  private fullText = '';
  private typingTimer?: Phaser.Time.TimerEvent;
  private onFinish?: () => void;

  private portraitImg: Phaser.GameObjects.Image;
  private speakerText: Phaser.GameObjects.Text;
  private bodyText: Phaser.GameObjects.Text;
  private aiBadge: Phaser.GameObjects.Text;
  private promptText: Phaser.GameObjects.Text;
  private skipRing: Phaser.GameObjects.Graphics;
  private skipHoldMs = 0;
  private escHeld = false;

  constructor(scene: Phaser.Scene, x = GAME.WIDTH / 2, y = GAME.HEIGHT - 82) {
    super(scene, x, y);

    const width = 800;
    const height = 132;
    const panel = new Panel(scene, 0, 0, width, height, { accent: UI_COLORS.crystalCyan });
    scene.children.remove(panel);
    this.add(panel);

    this.portraitImg = scene.add.image(-width / 2 + 66, 0, 'portrait-arin').setScale(2.5);
    this.speakerText = scene.add
      .text(-width / 2 + 128, -height / 2 + 13, '', {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '19px',
        fontStyle: 'bold',
        color: UI_COLORS.goldHex,
      })
      .setOrigin(0, 0);

    this.aiBadge = scene.add
      .text(width / 2 - 126, -height / 2 + 16, '✦ AI', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: UI_COLORS.crystalCyanHex,
      })
      .setOrigin(1, 0)
      .setVisible(false);

    this.bodyText = scene.add
      .text(-width / 2 + 128, -18, '', {
        fontFamily: GAME.FONT,
        fontSize: '21px',
        color: UI_COLORS.textHex,
        wordWrap: { width: width - 168 },
        lineSpacing: 2,
      })
      .setOrigin(0, 0);

    this.promptText = scene.add
      .text(width / 2 - 22, height / 2 - 22, '▼', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        color: UI_COLORS.crystalCyanHex,
      })
      .setOrigin(0.5);

    scene.tweens.add({
      targets: this.promptText,
      y: height / 2 - 17,
      duration: 420,
      yoyo: true,
      repeat: -1,
    });

    const skipLabel = scene.add
      .text(width / 2 - 18, -height / 2 + 16, 'hold ESC to skip', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: UI_COLORS.mutedHex,
      })
      .setOrigin(1, 0);

    this.skipRing = scene.add.graphics();

    this.add([
      this.portraitImg,
      this.speakerText,
      this.aiBadge,
      this.bodyText,
      this.promptText,
      skipLabel,
      this.skipRing,
    ]);

    this.setScrollFactor(0);
    this.setDepth(DEPTH.overlay + 15);
    this.setVisible(false);
    scene.add.existing(this);

    const onAdvance = () => {
      if (!this.visible) return;
      this.advanceOrCompleteLine();
    };

    const onEscDown = () => {
      if (this.visible) this.escHeld = true;
    };
    const onEscUp = () => {
      this.escHeld = false;
      this.skipHoldMs = 0;
      this.skipRing.clear();
    };

    scene.input.keyboard?.on('keydown-SPACE', onAdvance);
    scene.input.keyboard?.on('keydown-ENTER', onAdvance);
    scene.input.keyboard?.on('keydown-ESC', onEscDown);
    scene.input.keyboard?.on('keyup-ESC', onEscUp);
    panel.bg.setInteractive({ useHandCursor: true }).on('pointerdown', onAdvance);

    const updateListener = (_time: number, delta: number) => {
      if (!this.visible || !this.escHeld) return;
      this.skipHoldMs += delta;
      const pct = Math.min(1, this.skipHoldMs / 600);
      this.skipRing.clear();
      this.skipRing.lineStyle(3, UI_COLORS.gold, 1);
      this.skipRing.beginPath();
      this.skipRing.arc(width / 2 - 108, -height / 2 + 22, 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      this.skipRing.strokePath();
      if (pct >= 1) {
        this.escHeld = false;
        this.skipHoldMs = 0;
        this.skipRing.clear();
        this.finishAll();
      }
    };

    scene.events.on('update', updateListener);
    scene.events.once('shutdown', () => {
      scene.events.off('update', updateListener);
      this.typingTimer?.remove(false);
      bus.emit('dialogue:active', { active: false });
    });
  }

  start(lines: readonly DialogueLine[], onFinish?: () => void, fromAi = false): void {
    if (lines.length === 0) {
      onFinish?.();
      return;
    }
    this.lines = [...lines];
    this.index = 0;
    this.onFinish = onFinish;
    this.aiBadge.setVisible(fromAi);
    this.setVisible(true);
    bus.emit('dialogue:active', { active: true });
    this.showCurrentLine();
  }

  /** Replace an unshown future line (used by non-blocking AiController — §15). */
  replaceLineIfPending(lineIndex: number, newText: string, fromAi = true): boolean {
    if (!this.visible || lineIndex <= this.index || lineIndex >= this.lines.length) {
      return false;
    }
    this.lines[lineIndex] = { ...this.lines[lineIndex], text: newText };
    if (fromAi) this.aiBadge.setVisible(true);
    return true;
  }

  private showCurrentLine(): void {
    const line = this.lines[this.index];
    if (!line) {
      this.finishAll();
      return;
    }

    const portraitKey =
      line.portrait === 'arin' ? portraitTexture(heroLook('arin')) : `portrait-${line.portrait}`;
    if (this.scene.textures.exists(portraitKey)) {
      this.portraitImg.setTexture(portraitKey);
    }

    const color =
      line.emotion === 'fierce' || line.emotion === 'grim'
        ? UI_COLORS.dangerHex
        : line.emotion === 'bright'
          ? UI_COLORS.crystalCyanHex
          : UI_COLORS.goldHex;

    this.speakerText.setText(line.speaker).setColor(color);
    this.fullText = line.text;
    this.typingTimer?.remove(false);

    const speed = save.settings.textSpeed;
    if (speed === 'instant') {
      this.charIndex = this.fullText.length;
      this.bodyText.setText(this.fullText);
      return;
    }

    this.charIndex = 0;
    this.bodyText.setText('');
    const delayMs = speed === 'fast' ? 12 : 24;

    this.typingTimer = this.scene.time.addEvent({
      delay: delayMs,
      repeat: Math.max(0, this.fullText.length - 1),
      callback: () => {
        this.charIndex += 1;
        this.bodyText.setText(this.fullText.slice(0, this.charIndex));
      },
    });
  }

  private advanceOrCompleteLine(): void {
    if (this.charIndex < this.fullText.length) {
      this.typingTimer?.remove(false);
      this.charIndex = this.fullText.length;
      this.bodyText.setText(this.fullText);
      return;
    }

    audio.playSfx('ui-hover');
    this.index += 1;
    if (this.index >= this.lines.length) {
      this.finishAll();
    } else {
      this.showCurrentLine();
    }
  }

  private finishAll(): void {
    this.typingTimer?.remove(false);
    this.setVisible(false);
    bus.emit('dialogue:active', { active: false });
    const cb = this.onFinish;
    this.onFinish = undefined;
    cb?.();
  }
}
