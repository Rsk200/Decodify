import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { heroLook, portraitTexture } from '@/core/heroLook';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { CHARACTERS } from '@/models/characters';
import { COMBO_WINDOW_MS } from '@/models/comboModel';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import type { CharacterId } from '@/types';
import { TouchControls } from '@/ui/TouchControls';
import {
  AbilitySlot,
  BossHealthBar,
  CheckpointPips,
  ComboMeter,
  HeartBar,
  HintBubble,
  drawHudPlate,
  showBossTitle,
} from '@/views/ui/components/HudWidgets';
import { UI_COLORS } from '@/views/ui/theme';

/** Ability id → medallion icon. */
const ABILITY_ICON: Record<string, string> = {
  'crystal-dash': 'ico-dash',
  'tide-pulse': 'ico-wave',
  'bubble-shield': 'ico-bubble',
  'water-glide': 'ico-dash',
  'freeze-ray': 'ico-freeze',
  'ice-block': 'ico-block',
  'ice-slide': 'ico-dash',
  'fire-blast': 'ico-fire',
  'heat-aura': 'ico-aura',
  'flame-dash': 'ico-dash',
};

/**
 * HUD Scene (§5.5):
 *  - Top-left: reactive Guardian portrait + life crystals
 *  - Top-centre: stage name (fades after 3 s) + checkpoint gems
 *  - Top-right: crystal counter, secret shard socket, pause; combo meter below
 *  - Under the portrait: strike + ability medallions with live key glyphs and cooldown sweeps
 *  - Dynamic: boss health bar, boss name card and Pip's hint card
 */
export class HudScene extends Phaser.Scene {
  private portrait!: Phaser.GameObjects.Image;
  private portraitFrame!: Phaser.GameObjects.Graphics;
  private heartBar!: HeartBar;
  private levelNameText!: Phaser.GameObjects.Text;
  private checkpointPips!: CheckpointPips;
  private coinsText!: Phaser.GameObjects.Text;
  private secretIcon!: Phaser.GameObjects.Image;
  private combo!: ComboMeter;
  private slotStrike!: AbilitySlot;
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
    drawHudPlate(plates, 34, 12, 168, 34);
    drawHudPlate(plates, GAME.WIDTH - 182, 12, 170, 34);

    // Top-left: Guardian medallion + hearts
    this.portrait = this.add
      .image(34, 32, portraitTexture(heroLook(gameState.activeCharacter)))
      .setScrollFactor(0)
      .setScale(1.28)
      .setDepth(DEPTH.hud + 1);
    this.portraitFrame = this.add.graphics({ x: 34, y: 32 }).setScrollFactor(0).setDepth(DEPTH.hud + 2);

    this.heartBar = new HeartBar(this, 70, 29);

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
      .image(GAME.WIDTH - 160, 29, TEX.coin)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(GAME.WIDTH - 143, 29, '0', {
        fontFamily: GAME.MONO,
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#dffaff',
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    this.secretIcon = this.add
      .image(GAME.WIDTH - 76, 29, TEX.secret)
      .setScrollFactor(0)
      .setScale(0.9)
      .setDepth(DEPTH.hud);

    const pause = this.add.graphics({ x: GAME.WIDTH - 34, y: 29 }).setScrollFactor(0).setDepth(DEPTH.hud);
    const drawPause = (hover: boolean) => {
      pause.clear();
      pause.fillStyle(hover ? UI_COLORS.gold : 0xf2efff, 1).fillRect(-6, -7, 4, 14).fillRect(2, -7, 4, 14);
    };
    drawPause(false);
    this.add
      .zone(GAME.WIDTH - 34, 29, 40, 34)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => drawPause(true))
      .on('pointerout', () => drawPause(false))
      .on('pointerdown', () => this.pauseGame());

    // Under the portrait: strike first, then the Guardian's powers. The ground stays clear.
    const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    const slotY = 78;
    this.slotStrike = new AbilitySlot(this, 34, slotY, 18);
    this.slotPrimary = new AbilitySlot(this, 78, slotY, 18);
    this.slotSecondary = new AbilitySlot(this, 122, slotY, 18);
    this.slotDash = new AbilitySlot(this, 166, slotY, 18);

    // Dynamic widgets
    this.bossBar = new BossHealthBar(this);
    this.hintBubble = new HintBubble(this);
    this.combo = new ComboMeter(this);

    this.toast = this.add
      .text(GAME.WIDTH / 2, 84, '', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        color: UI_COLORS.textHex,
        backgroundColor: '#0b0919d0',
        padding: { x: 14, y: 7 },
        align: 'center',
        wordWrap: { width: 520 },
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
          this.spawnPlusPop(GAME.WIDTH - 112, 24, `+${delta}`);
        }
      }),
      bus.on('lives:changed', ({ delta }) => {
        this.refreshStats();
        if (delta && delta < 0) {
          this.flashPortrait(UI_COLORS.danger);
          if (!save.settings.reducedMotion) {
            this.tweens.add({ targets: this.portrait, x: { from: 28, to: 34 }, duration: 260, ease: 'Bounce.easeOut' });
          }
        }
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
      bus.on('combo:changed', ({ count, multiplier }) => this.combo.show(count, multiplier, COMBO_WINDOW_MS)),
      bus.on('boss:intro', ({ name, title }) => showBossTitle(this, name, title)),
      bus.on('settings:changed', () => this.refreshCharacterHud(gameState.activeCharacter)),
      bus.on('toast', ({ text }) => {
        if (text) this.showToast(text);
      }),
    );

    if (level?.hint) {
      this.time.delayedCall(380, () => this.showToast(level.hint ?? ''));
    }

    this.input.keyboard?.on('keydown-H', () => this.hintBubble.dismiss());

    if (coarse) {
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
    this.portrait.setTexture(portraitTexture(heroLook(charId)));
    this.drawPortraitFrame(cfg.accent);

    this.slotStrike.configure(input.glyphFor('strike'), 'ico-slash', cfg.accent);
    const slots = [
      ['primary', this.slotPrimary],
      ['secondary', this.slotSecondary],
      ['dash', this.slotDash],
    ] as const;
    for (const [slot, widget] of slots) {
      const ability = cfg.abilities.find((a) => a.slot === slot);
      const unlocked = slot !== 'dash' || charId !== 'arin' || save.crystalDashUnlocked;
      widget.configure(
        input.glyphFor(slot),
        ABILITY_ICON[ability?.id ?? ''] ?? 'ico-dash',
        cfg.accent,
        Boolean(ability) && unlocked,
      );
    }
    // Arin only dashes: keep the medallions side by side.
    this.slotDash.setX(charId === 'arin' ? 78 : 166);
  }

  private drawPortraitFrame(accent: number): void {
    const g = this.portraitFrame.clear();
    g.lineStyle(3, 0x1a1020, 1).strokeRect(-24, -24, 48, 48);
    g.lineStyle(2, accent, 1).strokeRect(-23, -23, 46, 46);
    g.fillStyle(accent, 1);
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) g.fillTriangle(sx * 26, sy * 26, sx * 14, sy * 26, sx * 26, sy * 14);
    }
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.heartBar.updateLives(gameState.lives, 3);
    const secretFound =
      gameState.secretFoundInLevel || Boolean(save.statsFor(this.levelId)?.secretFound);
    this.secretIcon.setTint(secretFound ? 0xffffff : 0x2a2448).setAlpha(secretFound ? 1 : 0.75);
  }

  private flashPortrait(tint: number): void {
    this.drawPortraitFrame(tint);
    this.time.delayedCall(260, () => {
      if (this.portraitFrame?.active) this.drawPortraitFrame(CHARACTERS[gameState.activeCharacter].accent);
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
