import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { aiController } from '@/controllers/AiController';
import { HERO_ORIGIN_Y } from '@/content/player';
import { heroLook, heroTexture, portraitTexture } from '@/core/heroLook';
import { TEX } from '@/core/textures';
import { buildWorldMap } from '@/core/worldMap';
import { WORLDS } from '@/levels/worlds';
import { CHARACTERS, CHARACTER_ORDER } from '@/models/characters';
import { WORLD_MAP_CH2_WHISPER } from '@/models/dialogue';
import { DEFAULT_PAR_MS, PAR_MS, rankFor, rankScore, type Rank } from '@/models/rankModel';
import { router } from '@/routes/SceneRouter';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import type { CharacterId, LevelDef } from '@/types';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { Panel } from '@/views/ui/components/Panel';
import { addDrift, addHeading } from '@/views/ui/cinema';
import { UI_COLORS } from '@/views/ui/theme';

interface MapNode {
  kind: 'level' | 'chapter2';
  level?: LevelDef;
  x: number;
  y: number;
  unlocked: boolean;
  completed: boolean;
  accent: number;
  gem: Phaser.GameObjects.Graphics;
}

const NODE_POSITIONS: Array<{ x: number; y: number }> = [
  { x: 82, y: 250 },
  { x: 240, y: 196 },
  { x: 400, y: 262 },
  { x: 560, y: 190 },
  { x: 720, y: 250 },
  { x: 884, y: 200 }, // Chapter Two sealed fog node
];

const RANK_COLORS: Record<Rank, string> = { S: '#ffd36b', A: '#8ff4ff', B: '#b9a6ff', C: '#c9c3d8' };

/**
 * World Map Scene (`SCENES.LEVEL_SELECT` — §6.4):
 * Painted realm map (Forest -> Caverns -> Aqueduct -> Citadel -> Inferno -> Chapter Two Fog) that
 * regains its light as stages are cleared, running avatar, rank medals, level stats info card, Guardian selector, Chapter Two teaser whisper,
 * and the non-negotiable `U` Judge Shortcut.
 */
export class LevelSelectScene extends Phaser.Scene {
  private nodes: MapNode[] = [];
  private selected = 0;
  private avatar!: Phaser.GameObjects.Sprite;
  private avatarGlow!: Phaser.GameObjects.Image;
  private infoTitle!: Phaser.GameObjects.Text;
  private infoMeta!: Phaser.GameObjects.Text;
  private infoBanter!: Phaser.GameObjects.Text;
  private infoPortrait!: Phaser.GameObjects.Image;
  private toastText!: Phaser.GameObjects.Text;
  private whisperIndex = 0;
  private chosenCharacter: CharacterId | null = null;
  private padCooldownUntil = 0;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(data?: { toast?: string }): void {
    this.nodes = [];
    this.chosenCharacter = null;
    router.revealIn(this, 120);
    audio.playMusic('title');

    const reduced = save.settings.reducedMotion;
    const levels = WORLDS.flatMap((w) => w.levels);
    const unlockedFlags = levels.map((l) => save.isUnlocked(l.id));

    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x080614).setOrigin(0);
    this.add.image(0, 0, buildWorldMap(this, unlockedFlags)).setOrigin(0);
    addDrift(this);
    addHeading(this, GAME.WIDTH / 2, 32, 'REALMS OF THE CRYSTAL CORE', 26);

    this.drawPaths(unlockedFlags, reduced);

    levels.forEach((level, idx) => {
      const pos = NODE_POSITIONS[idx] ?? { x: 90 + idx * 130, y: 230 };
      const unlocked = unlockedFlags[idx];
      const completed = save.isCompleted(level.id) || Boolean(save.bestFor(level.id));
      const accent = CHARACTERS[level.character ?? 'arin'].accent;
      this.addNode({ kind: 'level', level, ...pos, unlocked, completed, accent });

      if (unlocked) {
        this.add
          .text(pos.x, pos.y, String(idx + 1), {
            fontFamily: GAME.DISPLAY_FONT,
            fontSize: '20px',
            fontStyle: '900',
            color: '#ffffff',
            stroke: '#150b22',
            strokeThickness: 4,
          })
          .setOrigin(0.5);
      } else {
        this.drawLock(pos.x, pos.y);
      }
      this.add
        .text(pos.x, pos.y + 34, level.name, {
          fontFamily: GAME.FONT,
          fontSize: '15px',
          fontStyle: 'bold',
          color: unlocked ? '#ffffff' : '#a59dc9',
          stroke: '#0a0714',
          strokeThickness: 4,
          align: 'center',
          wordWrap: { width: 130 },
          lineSpacing: -3,
        })
        .setOrigin(0.5, 0);
      const rank = completed ? this.rankOf(level.id) : undefined;
      if (rank) {
        this.add
          .text(pos.x + 26, pos.y - 22, rank, {
            fontFamily: GAME.DISPLAY_FONT,
            fontSize: '22px',
            fontStyle: '900',
            color: RANK_COLORS[rank],
            stroke: '#150b22',
            strokeThickness: 6,
          })
          .setOrigin(0.5);
      }
    });

    // Chapter Two sealed fog rune node (§6.4)
    const ch2 = NODE_POSITIONS[5];
    this.addNode({ kind: 'chapter2', ...ch2, unlocked: false, completed: false, accent: 0xb8a9ff });
    const rune = this.add.image(ch2.x, ch2.y, TEX.secret).setTint(0xb8a9ff).setScale(0.85);
    if (!reduced) this.tweens.add({ targets: rune, alpha: 0.35, duration: 1100, yoyo: true, repeat: -1 });
    this.add
      .text(ch2.x, ch2.y + 34, 'Chapter Two\ncoming soon', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#c9bdf2',
        stroke: '#0a0714',
        strokeThickness: 4,
        align: 'center',
        lineSpacing: -3,
      })
      .setOrigin(0.5, 0);

    // Running hero on the map
    const first = this.nodes[0] ?? { x: 82, y: 250 };
    this.avatarGlow = this.add.image(first.x, first.y, TEX.glow).setBlendMode(Phaser.BlendModes.ADD).setScale(1.5).setAlpha(0.6);
    this.avatar = this.add.sprite(first.x, first.y, 'hero-arin', 0).setOrigin(0.5, HERO_ORIGIN_Y).setScale(1.2);

    // Bottom Info Card Panel
    new Panel(this, GAME.WIDTH / 2, 438, GAME.WIDTH - 40, 128, {
      accent: UI_COLORS.crystalCyan,
    });

    this.infoPortrait = this.add.image(84, 438, 'portrait-arin').setScale(2.5);
    this.infoTitle = this.add
      .text(146, 386, '', {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#ffe6a8',
      })
      .setOrigin(0, 0);

    this.infoMeta = this.add
      .text(146, 417, '', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        fontStyle: 'bold',
        color: UI_COLORS.crystalCyanHex,
        wordWrap: { width: 600 },
      })
      .setOrigin(0, 0);

    this.infoBanter = this.add
      .text(146, 444, '', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        color: '#cfc8ee',
        wordWrap: { width: 590 },
      })
      .setOrigin(0, 0);

    new Button(this, GAME.WIDTH - 126, 418, 'Enter Stage', {
      width: 172,
      height: 38,
      primary: true,
      onClick: () => this.activateSelected(),
    });

    new Button(this, GAME.WIDTH - 126, 464, 'Settings', {
      width: 172,
      height: 32,
      onClick: () =>
        router.transitionTo(this, SCENES.SETTINGS, { returnTo: SCENES.LEVEL_SELECT }, 'fade', 130),
    });

    this.toastText = this.add
      .text(GAME.WIDTH / 2, 76, '', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        fontStyle: 'bold',
        color: UI_COLORS.goldHex,
        backgroundColor: '#141228ee',
        padding: { x: 14, y: 6 },
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 17,
        '← → select     ENTER play     TAB Guardian     1-5 quick play     U judge on     CTRL+U judge off     ESC title',
        { fontFamily: GAME.FONT, fontSize: '14px', color: '#b6afdc' },
      )
      .setOrigin(0.5);

    this.buildJudgeBadge();
    this.select(0, true);

    if (data?.toast) {
      this.flashToast(data.toast);
    }

    this.input.keyboard?.on('keydown-LEFT', () => this.move(-1));
    this.input.keyboard?.on('keydown-A', () => this.move(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.move(1));
    this.input.keyboard?.on('keydown-D', () => this.move(1));
    this.input.keyboard?.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      this.cycleGuardian();
    });
    this.input.keyboard?.on('keydown-C', () => this.cycleGuardian());
    this.input.keyboard?.on('keydown-ENTER', () => this.activateSelected());
    this.input.keyboard?.on('keydown-SPACE', () => this.activateSelected());
    this.input.keyboard?.on('keydown-U', (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        this.disableJudgeMode();
      } else {
        this.triggerJudgeUnlock();
      }
    });
    this.input.keyboard?.on('keydown-ESC', () =>
      router.transitionTo(this, SCENES.TITLE, undefined, 'fade', 140),
    );
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.nodes.length && this.nodes[index]?.kind === 'level') {
        this.select(index);
        this.activateSelected();
      }
    });
  }

  override update(time: number): void {
    if (time < this.padCooldownUntil) return;
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pad = navigator.getGamepads()[0];
    if (!pad) return;
    const ax = pad.axes[0] ?? 0;
    if (ax < -0.5 || pad.buttons[14]?.pressed) {
      this.move(-1);
      this.padCooldownUntil = time + 200;
    } else if (ax > 0.5 || pad.buttons[15]?.pressed) {
      this.move(1);
      this.padCooldownUntil = time + 200;
    } else if (pad.buttons[0]?.pressed) {
      this.padCooldownUntil = time + 300;
      this.activateSelected();
    } else if (pad.buttons[1]?.pressed) {
      this.padCooldownUntil = time + 300;
      router.transitionTo(this, SCENES.TITLE, undefined, 'fade', 140);
    }
  }

  private addNode(node: Omit<MapNode, 'gem'>): void {
    const gem = this.add.graphics({ x: node.x, y: node.y });
    const index = this.nodes.length;
    this.nodes.push({ ...node, gem });
    this.drawNode(this.nodes[index], false);
    this.add
      .zone(node.x, node.y + 8, 76, 84)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => this.select(index))
      .on('pointerdown', () => {
        this.select(index);
        this.activateSelected();
      });
  }

  /** Octagonal bronze medallion with a jewel face; the selected one flares gold. */
  private drawNode(node: MapNode, active: boolean): void {
    const oct = (r: number) =>
      Array.from({ length: 8 }, (_, i) => {
        const a = (i + 0.5) * (Math.PI / 4);
        return new Phaser.Math.Vector2(Math.cos(a) * r, Math.sin(a) * r);
      });
    const g = node.gem.clear();
    const open = node.unlocked;
    if (active) for (const [r, a] of [[46, 0.1], [40, 0.16], [35, 0.26]] as const) g.fillStyle(0xffd36b, a).fillCircle(0, 0, r);
    g.fillStyle(0x000000, 0.45).fillPoints(oct(29).map((p) => new Phaser.Math.Vector2(p.x, p.y + 4)), true);
    g.fillStyle(active ? 0xffe9a6 : open ? 0xc9974a : 0x4a4266, 1).fillPoints(oct(29), true);
    g.fillStyle(0x150b22, 1).fillPoints(oct(25.5), true);
    g.fillStyle(open ? node.accent : 0x2a2448, open ? 0.55 : 1).fillPoints(oct(23), true);
    if (open) {
      g.fillStyle(0xffffff, 0.22).fillPoints([...oct(23).slice(4, 8), new Phaser.Math.Vector2(0, 0)], true);
    }
  }

  private drawLock(x: number, y: number): void {
    const g = this.add.graphics({ x, y });
    g.lineStyle(3, 0x9b94c9, 1).beginPath().arc(0, -3, 6, Math.PI, 0).strokePath();
    g.fillStyle(0x9b94c9, 1).fillRoundedRect(-9, -3, 18, 13, 2);
    g.fillStyle(0x2a2448, 1).fillCircle(0, 3, 2.2);
  }

  /** Curved road of light between the realms. */
  private drawPaths(unlocked: readonly boolean[], reduced: boolean): void {
    const g = this.add.graphics();
    for (let i = 0; i < NODE_POSITIONS.length - 1; i++) {
      const a = NODE_POSITIONS[i];
      const b = NODE_POSITIONS[i + 1];
      const midX = (a.x + b.x) / 2;
      const curve = new Phaser.Curves.CubicBezier(
        new Phaser.Math.Vector2(a.x, a.y),
        new Phaser.Math.Vector2(midX, a.y),
        new Phaser.Math.Vector2(midX, b.y),
        new Phaser.Math.Vector2(b.x, b.y),
      );
      const lit = Boolean(unlocked[i + 1]);
      const points = curve.getPoints(28);
      g.lineStyle(9, 0x0a0714, 0.6).strokePoints(points);
      if (lit) {
        g.lineStyle(9, 0x5ee7ff, 0.22).strokePoints(points);
        g.lineStyle(3, 0xcffaff, 0.95).strokePoints(points);
      } else {
        g.fillStyle(0x8a80b8, 0.75);
        points.forEach((p, k) => k % 3 === 0 && g.fillCircle(p.x, p.y, 2));
      }
      if (lit && !reduced) {
        const spark = this.add.image(a.x, a.y, TEX.glow).setTint(0x8ff4ff).setScale(0.35).setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.addCounter({
          from: 0,
          to: 1,
          duration: 1500,
          delay: i * 260,
          repeat: -1,
          repeatDelay: 500,
          ease: 'Sine.easeInOut',
          onUpdate: (tw) => {
            const p = curve.getPoint(tw.getValue() ?? 0);
            spark.setPosition(p.x, p.y);
          },
        });
      }
    }
  }

  private rankOf(levelId: string): Rank | undefined {
    const st = save.statsFor(levelId);
    if (!st) return undefined;
    return rankFor(
      rankScore({
        crystals: st.crystals,
        totalCrystals: st.totalCrystals,
        secretFound: st.secretFound,
        deaths: st.deaths ?? 0,
        timeMs: st.bestTimeMs ?? DEFAULT_PAR_MS,
        bestCombo: st.bestCombo ?? 0,
        parMs: PAR_MS[levelId] ?? DEFAULT_PAR_MS,
      }),
    );
  }

  private triggerJudgeUnlock(): void {
    if (save.judgeModeActive) {
      this.flashToast('Judge Mode is already ON · press CTRL+U (or click the badge) to turn it off');
      return;
    }
    const allIds = WORLDS.flatMap((w) => w.levels.map((l) => l.id));
    save.enableJudgeMode(allIds);
    audio.playSfx('unlock-fanfare');
    this.scene.restart({ toast: 'Judge mode ON: all levels and Guardians unlocked · CTRL+U to turn off' });
  }

  private disableJudgeMode(): void {
    if (!save.disableJudgeMode()) {
      this.flashToast('Judge Mode is already OFF · press U to turn it on');
      return;
    }
    audio.playSfx('ui-back');
    this.scene.restart({ toast: 'Judge mode OFF: your own progress is restored' });
  }

  private buildJudgeBadge(): void {
    const on = save.judgeModeActive;
    const x = GAME.WIDTH - 104;
    const y = 32;
    const w = 152;
    const h = 30;
    const accent = on ? UI_COLORS.gold : UI_COLORS.panelBorder;

    const glow = this.add.graphics();
    if (on) {
      glow.fillStyle(UI_COLORS.gold, 0.18);
      glow.fillRoundedRect(x - w / 2 - 5, y - h / 2 - 5, w + 10, h + 10, 18);
      if (!save.settings.reducedMotion) {
        this.tweens.add({ targets: glow, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });
      }
    }
    const pill = this.add.graphics();
    const draw = (hover: boolean) => {
      pill.clear();
      pill.fillStyle(on ? 0x4a3a12 : UI_COLORS.panel, hover ? 1 : 0.92);
      pill.fillRoundedRect(x - w / 2, y - h / 2, w, h, 15);
      pill.lineStyle(2, hover ? UI_COLORS.gold : accent, 1);
      pill.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 15);
    };
    draw(false);

    this.add
      .circle(x - w / 2 + 16, y, 5, on ? UI_COLORS.success : 0x5a5480)
      .setStrokeStyle(1, 0x000000, 0.4);
    this.add
      .text(x + 6, y, on ? 'Judge mode on' : 'Judge mode off', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: on ? UI_COLORS.goldHex : UI_COLORS.mutedHex,
      })
      .setOrigin(0.5);

    this.add
      .zone(x, y, w, h)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => draw(true))
      .on('pointerout', () => draw(false))
      .on('pointerdown', () => (on ? this.disableJudgeMode() : this.triggerJudgeUnlock()));
  }

  private cycleGuardian(): void {
    const unlockedChars = CHARACTER_ORDER.filter((id) => save.isCharacterUnlocked(id));
    if (unlockedChars.length <= 1) {
      this.flashToast('Rescue more Guardians to switch heroes! (Or press U for Judge Mode)');
      return;
    }
    const current = this.effectiveGuardian();
    const nextIdx = (unlockedChars.indexOf(current) + 1) % unlockedChars.length;
    this.chosenCharacter = unlockedChars[nextIdx];
    audio.playSfx('ui-confirm');
    this.refreshInfoCard();
  }

  private effectiveGuardian(): CharacterId {
    if (this.chosenCharacter && save.isCharacterUnlocked(this.chosenCharacter)) {
      return this.chosenCharacter;
    }
    const node = this.nodes[this.selected];
    const rec = node?.level?.character ?? 'arin';
    return save.isCharacterUnlocked(rec) ? rec : 'arin';
  }

  private select(index: number, instant = false): void {
    if (this.nodes.length === 0) return;
    this.selected = (index + this.nodes.length) % this.nodes.length;
    if (!instant) audio.playSfx('ui-hover');

    this.nodes.forEach((node, idx) => this.drawNode(node, idx === this.selected));

    const target = this.nodes[this.selected];
    if (target) {
      this.tweens.killTweensOf([this.avatar, this.avatarGlow]);
      const y = target.y - 46;
      if (instant || save.settings.reducedMotion) {
        this.avatar.setPosition(target.x, y);
        this.avatarGlow.setPosition(target.x, y - 8);
        this.avatar.play(`${this.avatar.texture.key.slice(5)}-idle`, true);
      } else {
        const look = this.avatar.texture.key.slice(5);
        this.avatar.setFlipX(target.x < this.avatar.x).play(`${look}-run`, true);
        this.tweens.add({
          targets: this.avatar,
          x: target.x,
          y,
          duration: 300,
          ease: 'Sine.easeInOut',
          onComplete: () => this.avatar.setFlipX(false).play(`${this.avatar.texture.key.slice(5)}-idle`, true),
        });
        this.tweens.add({ targets: this.avatarGlow, x: target.x, y: y - 8, duration: 300, ease: 'Sine.easeInOut' });
      }
    }

    this.refreshInfoCard();
  }

  private refreshInfoCard(): void {
    const node = this.nodes[this.selected];
    if (!node) return;

    if (node.kind === 'chapter2') {
      this.infoPortrait.setTexture('portrait-umbra');
      this.infoTitle.setText('Chapter Two: The Sixth Horizon');
      this.infoMeta.setText('Sealed beyond the fog     Complete Chapter One for the teaser');
      this.infoBanter.setText(WORLD_MAP_CH2_WHISPER[this.whisperIndex % WORLD_MAP_CH2_WHISPER.length]);
      return;
    }

    const level = node.level!;
    const guardId = this.effectiveGuardian();
    const guard = CHARACTERS[guardId];
    const look = heroLook(guardId);
    this.infoPortrait.setTexture(portraitTexture(look));
    this.avatarGlow.setTint(guard.accent);
    if (this.avatar.texture.key !== heroTexture(look)) {
      this.avatar.setTexture(heroTexture(look), 0).play(`${look}-idle`);
    }

    const st = save.statsFor(level.id);
    const best = save.bestFor(level.id);
    const crystalsStr = st
      ? `Crystals ${st.crystals}/${Math.max(st.crystals, st.totalCrystals || st.crystals)}`
      : best
        ? `Crystals ${best.coins}`
        : 'Unexplored';
    const secretStr = st?.secretFound ? 'Secret found' : 'Secret hidden';
    const timeStr = st?.bestTimeMs != null ? `${(st.bestTimeMs / 1000).toFixed(1)}s` : '--';
    const rank = node.completed ? this.rankOf(level.id) : undefined;
    const tag = node.unlocked ? (node.completed ? `     Cleared${rank ? `, rank ${rank}` : ''}` : '') : '     Locked';

    this.infoTitle.setText(`${level.name}${tag}`);
    this.infoMeta.setText(
      `${guard.name}, ${guard.title}     ${crystalsStr}     ${secretStr}     Best ${timeStr}`,
    );

    const fallbackBanter =
      level.hint ?? `${guard.name} stands ready to reclaim ${level.name}.`;
    this.infoBanter.setText(fallbackBanter);

    if (node.unlocked) {
      aiController.requestUpgrade(
        `map:${level.id}:${guardId}`,
        `Write one upbeat banter line (max 85 chars) spoken by ${guard.name} (${guard.title}) before entering "${level.name}".`,
        fallbackBanter,
        (aiLine) => {
          if (this.scene.isActive() && this.nodes[this.selected]?.level?.id === level.id) {
            this.infoBanter.setText(`✦ ${aiLine}`);
          }
        },
        2000,
      );
    }
  }

  private move(delta: number): void {
    this.chosenCharacter = null;
    this.select(this.selected + delta);
  }

  private activateSelected(): void {
    const node = this.nodes[this.selected];
    if (!node) return;

    if (node.kind === 'chapter2') {
      audio.playSfx('fizzle');
      this.whisperIndex += 1;
      this.infoBanter.setText(WORLD_MAP_CH2_WHISPER[this.whisperIndex % WORLD_MAP_CH2_WHISPER.length]);
      this.flashToast('Sealed… for now.');
      return;
    }

    if (!node.unlocked || !node.level) {
      audio.playSfx('fizzle');
      if (save.settings.screenShake !== 'off') {
        this.cameras.main.shake(110, 0.004);
      }
      this.flashToast('Beat the previous stage (or press U for Judge Mode) to unlock!');
      return;
    }

    const hero = this.effectiveGuardian();
    gameState.startRun(node.level.id, hero);
    // <= 100 ms transition so Playwright E2E (700 ms wait) reliably detects Game + Hud active
    router.transitionTo(
      this,
      SCENES.GAME,
      { levelId: node.level.id, characterId: hero },
      'crystal-shard',
      90,
    );
  }

  private flashToast(msg: string): void {
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(msg).setAlpha(1);
    this.tweens.add({
      targets: this.toastText,
      alpha: 0,
      delay: 2600,
      duration: 380,
    });
  }
}
