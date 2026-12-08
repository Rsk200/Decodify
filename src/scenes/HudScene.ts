import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { CHARACTERS } from '@/models/characters';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import type { CharacterId } from '@/types';
import { TouchControls } from '@/ui/TouchControls';
import {
  AbilitySlot,
  BossHealthBar,
  CheckpointPips,
  HeartBar,
  HintBubble,
} from '@/views/ui/components/HudWidgets';
import { UI_COLORS } from '@/views/ui/theme';

/**
 * HUD Scene (§5.5):
 *  - Top-left: reactive Guardian portrait + HeartBar (up to cap 5)
 *  - Top-centre: level title (fades out after 3 s) + CheckpointPips (◇◇◇ -> ◆◆◇)
 *  - Top-right: crystal counter (+1 pop) + secret Core fragment indicator (◆/◇)
 *  - Bottom-left: AbilitySlot widgets with live key/gamepad glyphs + radial cooldowns
 *  - Dynamic: BossHealthBar (3-phase markers) & Pip HintBubble (with ✦ AI badge)
 */
export class HudScene extends Phaser.Scene {
  private portrait!: Phaser.GameObjects.Image;
  private portraitFrame!: Phaser.GameObjects.Rectangle;
  private heartBar!: HeartBar;
  private levelNameText!: Phaser.GameObjects.Text;
  private checkpointPips!: CheckpointPips;
  private coinsText!: Phaser.GameObjects.Text;
  private secretText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private slotPrimary!: AbilitySlot;
  private slotSecondary!: AbilitySlot;
  private slotDash!: AbilitySlot;
  private hintBubble!: HintBubble;
  private bossBar!: BossHealthBar;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private cooldownEnds: Record<'primary' | 'secondary' | 'dash', { end: number; total: number }> = {
    primary: { end: 0, total: 1 },
    secondary: { end: 0, total: 1 },
    dash: { end: 0, total: 1 },
  };
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);
    const totalCheckpoints =
      level?.objects?.filter((o) => o.type === 'checkpoint.shrine').length ?? 0;

    // Top-left & top-right glass backing plates
    const plates = this.add.graphics().setScrollFactor(0).setDepth(DEPTH.hud - 1);
    plates.fillStyle(0x000000, 0.28);
    plates.fillRoundedRect(8, 10, 196, 46, 14);
    plates.fillRoundedRect(GAME.WIDTH - 172, 10, 164, 34, 12);
    plates.fillStyle(UI_COLORS.bgBase, 0.62);
    plates.fillRoundedRect(6, 6, 196, 46, 14);
    plates.fillRoundedRect(GAME.WIDTH - 174, 9, 164, 34, 12);
    plates.lineStyle(1, UI_COLORS.panelBorder, 0.7);
    plates.strokeRoundedRect(6, 6, 196, 46, 14);
    plates.strokeRoundedRect(GAME.WIDTH - 174, 9, 164, 34, 12);

    // Top-left: Guardian Portrait + Hearts
    this.portraitFrame = this.add
      .rectangle(30, 30, 42, 42, UI_COLORS.panel, 0.92)
      .setStrokeStyle(2, UI_COLORS.crystalCyan, 0.9)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    this.portrait = this.add
      .image(30, 30, 'portrait-arin')
      .setScrollFactor(0)
      .setDepth(DEPTH.hud + 1);

    this.heartBar = new HeartBar(this, 62, 30);

    // Top-centre: Level Title (fades after 3 s) + Checkpoint Pips
    this.levelNameText = this.add
      .text(GAME.WIDTH / 2, 14, level?.name ?? '', {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: UI_COLORS.textHex,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#000000aa', 4);

    this.time.delayedCall(3000, () => {
      if (this.levelNameText?.active) {
        this.tweens.add({ targets: this.levelNameText, alpha: 0.25, duration: 500 });
      }
    });

    this.checkpointPips = new CheckpointPips(this, GAME.WIDTH / 2, 43);
    this.checkpointPips.updatePips(totalCheckpoints, gameState.activeCheckpointIndex);

    // Top-right: Crystals + Secret Fragment + Pause button
    const crystalIcon = this.add
      .image(GAME.WIDTH - 148, 26, TEX.coin)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(GAME.WIDTH - 130, 26, '0', {
        fontFamily: GAME.MONO,
        fontSize: '17px',
        fontStyle: 'bold',
        color: UI_COLORS.crystalCyanHex,
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    this.secretText = this.add
      .text(GAME.WIDTH - 68, 26, '◇', {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        color: UI_COLORS.goldHex,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 26, 26, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        color: UI_COLORS.textHex,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    // Bottom-left: Ability Slots with high-contrast backing plate
    const tray = this.add.graphics().setScrollFactor(0).setDepth(DEPTH.hud - 1);
    tray.fillStyle(0x000000, 0.28);
    tray.fillRoundedRect(7, GAME.HEIGHT - 67, 162, 62, 14);
    tray.fillStyle(UI_COLORS.bgBase, 0.66);
    tray.fillRoundedRect(5, GAME.HEIGHT - 70, 162, 62, 14);
    tray.lineStyle(1, UI_COLORS.panelBorder, 0.7);
    tray.strokeRoundedRect(5, GAME.HEIGHT - 70, 162, 62, 14);
    this.slotPrimary = new AbilitySlot(this, 36, GAME.HEIGHT - 44);
    this.slotSecondary = new AbilitySlot(this, 86, GAME.HEIGHT - 44);
    this.slotDash = new AbilitySlot(this, 136, GAME.HEIGHT - 44);

    // Dynamic widgets
    this.bossBar = new BossHealthBar(this);
    this.hintBubble = new HintBubble(this);

    this.toast = this.add
      .text(GAME.WIDTH / 2, 84, '', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: UI_COLORS.textHex,
        backgroundColor: '#141228cc',
        padding: { x: 14, y: 7 },
        align: 'center',
        wordWrap: { width: 440 },
      })
      .setShadow(0, 2, '#000000aa', 3)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud + 3)
      .setAlpha(0);

    this.refreshCharacterHud(gameState.activeCharacter);
    this.refreshStats();

    this.unsubscribers.push(
      bus.on('coins:changed', ({ delta }) => {
        this.refreshStats();
        if (delta && delta > 0 && !save.settings.reducedMotion) {
          this.tweens.add({
            targets: [crystalIcon, this.coinsText],
            scale: { from: 1.28, to: 1 },
            duration: 150,
          });
          this.spawnPlusPop(GAME.WIDTH - 118, 22, `+${delta}`);
        }
      }),
      bus.on('lives:changed', ({ delta }) => {
        this.refreshStats();
        if (delta && delta < 0) this.flashPortrait(UI_COLORS.danger);
      }),
      bus.on('secret:found', () => this.refreshStats()),
      bus.on('checkpoint:activated', ({ index, total }) => {
        this.checkpointPips.updatePips(total, index);
      }),
      bus.on('character:changed', ({ characterId }) => {
        this.refreshCharacterHud(characterId);
      }),
      bus.on('ability:used', ({ characterId, slot, cooldownMs }) => {
        const cfg = CHARACTERS[characterId];
        this.flashPortrait(cfg.accent);
        this.cooldownEnds[slot] = {
          end: this.time.now + cooldownMs,
          total: Math.max(1, cooldownMs),
        };
      }),
      bus.on('hint:show', ({ text, tier, fromAi }) => {
        this.hintBubble.showHint(text, tier, fromAi);
      }),
      bus.on('hint:hide', () => this.hintBubble.dismiss()),
      bus.on('boss:health', (payload) => {
        this.bossBar.updateBoss(
          payload.hp,
          payload.maxHp,
          payload.phase,
          payload.name,
          payload.visible,
        );
      }),
      bus.on('settings:changed', () => this.refreshCharacterHud(gameState.activeCharacter)),
      bus.on('toast', ({ text }) => {
        if (text) this.showToast(text);
      }),
    );

    if (level?.hint) {
      this.time.delayedCall(380, () => this.showToast(level.hint ?? ''));
    }

    this.input.keyboard?.on('keydown-H', () => this.hintBubble.dismiss());

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  override update(time: number): void {
    for (const slot of ['primary', 'secondary', 'dash'] as const) {
      const cd = this.cooldownEnds[slot];
      const rem = Math.max(0, cd.end - time);
      const ratio = rem / cd.total;
      const widget =
        slot === 'primary'
          ? this.slotPrimary
          : slot === 'secondary'
            ? this.slotSecondary
            : this.slotDash;
      widget.setCooldownRatio(ratio);
    }
  }

  private refreshCharacterHud(charId: CharacterId): void {
    const cfg = CHARACTERS[charId];
    this.portrait.setTexture(cfg.portraitKey);
    this.portraitFrame.setStrokeStyle(2, cfg.accent, 0.95);

    const pAbility = cfg.abilities.find((a) => a.slot === 'primary');
    const sAbility = cfg.abilities.find((a) => a.slot === 'secondary');
    const dAbility = cfg.abilities.find((a) => a.slot === 'dash');

    this.slotPrimary.configure(
      input.glyphFor('primary'),
      pAbility ? pAbility.name.split(' ')[0] : '',
      cfg.accent,
      Boolean(pAbility),
    );
    this.slotSecondary.configure(
      input.glyphFor('secondary'),
      sAbility ? sAbility.name.split(' ')[0] : '',
      cfg.accent,
      Boolean(sAbility),
    );
    const dashUnlocked = charId !== 'arin' || save.crystalDashUnlocked;
    this.slotDash.configure(
      input.glyphFor('dash'),
      dAbility ? dAbility.name.split(' ')[0] : 'Dash',
      cfg.accent,
      Boolean(dAbility && dashUnlocked),
    );
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.heartBar.updateLives(gameState.lives, 3);
    const secretFound =
      gameState.secretFoundInLevel || Boolean(save.statsFor(this.levelId)?.secretFound);
    this.secretText
      .setText(secretFound ? '◆' : '◇')
      .setColor(secretFound ? UI_COLORS.goldHex : UI_COLORS.mutedHex);
  }

  private flashPortrait(tint: number): void {
    this.portraitFrame.setStrokeStyle(3, tint, 1);
    this.time.delayedCall(260, () => {
      if (this.portraitFrame?.active) {
        this.portraitFrame.setStrokeStyle(2, CHARACTERS[gameState.activeCharacter].accent, 0.95);
      }
    });
  }

  private spawnPlusPop(x: number, y: number, label: string): void {
    const pop = this.add
      .text(x, y, label, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: UI_COLORS.goldHex,
      })
      .setScrollFactor(0)
      .setDepth(DEPTH.hud + 4);

    this.tweens.add({
      targets: pop,
      y: y - 16,
      alpha: 0,
      duration: 520,
      onComplete: () => pop.destroy(),
    });
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 160,
      onComplete: () => {
        this.time.delayedCall(3800, () => {
          if (this.toast?.active) {
            this.tweens.add({ targets: this.toast, alpha: 0, duration: 350 });
          }
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
