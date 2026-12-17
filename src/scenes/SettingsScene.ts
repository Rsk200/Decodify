import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { defaultBindings } from '@/models/saveModel';
import { router } from '@/routes/SceneRouter';
import { formatKeyGlyph, input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import type { DeathAction, KeyBindings, ScreenShakeLevel, TextSpeedLevel } from '@/types';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { Panel } from '@/views/ui/components/Panel';
import { addBackdrop } from '@/views/ui/cinema';
import { UI_COLORS } from '@/views/ui/theme';

const ROW_Y0 = 78;
const ROW_H = 22.4;

/** Renders a numeric setting as a compact slider: `▰▰▰▰▱▱▱▱  80%`. */
function sliderText(value: number, min: number, max: number, label: string): string {
  const slots = 10;
  const filled = Math.round(((value - min) / (max - min)) * slots);
  const bar = '▰'.repeat(Math.max(0, Math.min(slots, filled))) + '▱'.repeat(Math.max(0, slots - filled));
  return `◀ ${bar} ${label.padStart(5)} ▶`;
}

interface SettingRow {
  label: string;
  getValueText: () => string;
  onAdjust: (dir: -1 | 1) => void;
}

/**
 * Settings & Accessibility Scene (§5.3):
 * Master/Music/SFX volume, screen shake, reduced motion, colour-blind hazard outlines,
 * text speed, adaptive Pip hints, AI dialogue toggle, and live key rebinding.
 */
export class SettingsScene extends Phaser.Scene {
  private rows: SettingRow[] = [];
  private rowTexts: Array<{ name: Phaser.GameObjects.Text; val: Phaser.GameObjects.Text }> = [];
  private selectedIndex = 0;
  private awaitingRebind: keyof KeyBindings | null = null;
  private returnTo: string = SCENES.TITLE;
  private overlayOnPause = false;
  private rowHighlight?: Phaser.GameObjects.Rectangle;

  constructor() {
    super(SCENES.SETTINGS);
  }

  create(data?: { returnTo?: string; overlayOnPause?: boolean }): void {
    this.returnTo = data?.returnTo ?? SCENES.TITLE;
    this.overlayOnPause = Boolean(data?.overlayOnPause);
    this.selectedIndex = 0;
    this.awaitingRebind = null;
    this.rowTexts = [];

    addBackdrop(this, 'cavern', 0.6, 240);
    new Panel(this, GAME.WIDTH / 2, GAME.HEIGHT / 2 - 20, 760, 452, {
      accent: UI_COLORS.crystalCyan,
      title: 'Settings',
    });

    this.buildRows();

    this.rowHighlight = this.add
      .rectangle(GAME.WIDTH / 2, ROW_Y0, 690, ROW_H - 2, UI_COLORS.crystalCyan, 0.1)
      .setStrokeStyle(1, UI_COLORS.gold, 0.55);

    this.rows.forEach((row, idx) => {
      const y = ROW_Y0 + idx * ROW_H;
      const name = this.add
        .text(150, y, row.label, {
          fontFamily: GAME.FONT,
          fontSize: '17px',
          color: UI_COLORS.textHex,
        })
        .setOrigin(0, 0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.selectRow(idx))
        .on('pointerdown', () => {
          this.selectRow(idx);
          row.onAdjust(1);
          this.refreshAll();
        });

      const val = this.add
        .text(812, y, row.getValueText(), {
          fontFamily: GAME.MONO,
          fontSize: '16px',
          color: UI_COLORS.crystalCyanHex,
        })
        .setOrigin(1, 0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.selectRow(idx))
        .on('pointerdown', (pointer: Phaser.Input.Pointer) => {
          this.selectRow(idx);
          // Click the left half of a value to decrease, right half to increase
          const mid = val.x - val.width / 2;
          row.onAdjust(pointer.worldX < mid ? -1 : 1);
          this.refreshAll();
        });

      this.rowTexts.push({ name, val });
    });

    new Button(this, GAME.WIDTH / 2 - 140, GAME.HEIGHT - 26, 'Reset Bindings', {
      width: 196,
      height: 34,
      onClick: () => {
        const updated = save.updateSettings({ bindings: defaultBindings() });
        bus.emit('settings:changed', { settings: updated });
        this.refreshAll();
      },
    });

    new Button(this, GAME.WIDTH / 2 + 140, GAME.HEIGHT - 26, 'Back (ESC)', {
      width: 196,
      height: 34,
      primary: true,
      onClick: () => this.closeSettings(),
    });

    this.selectRow(0);

    this.input.keyboard?.on('keydown-UP', () => {
      if (!this.awaitingRebind) this.selectRow(this.selectedIndex - 1);
    });
    this.input.keyboard?.on('keydown-W', () => {
      if (!this.awaitingRebind) this.selectRow(this.selectedIndex - 1);
    });
    this.input.keyboard?.on('keydown-DOWN', () => {
      if (!this.awaitingRebind) this.selectRow(this.selectedIndex + 1);
    });
    this.input.keyboard?.on('keydown-S', () => {
      if (!this.awaitingRebind) this.selectRow(this.selectedIndex + 1);
    });
    this.input.keyboard?.on('keydown-LEFT', () => this.adjustSelected(-1));
    this.input.keyboard?.on('keydown-A', () => this.adjustSelected(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.adjustSelected(1));
    this.input.keyboard?.on('keydown-D', () => this.adjustSelected(1));
    this.input.keyboard?.on('keydown-ENTER', () => this.adjustSelected(1));
    this.input.keyboard?.on('keydown-SPACE', () => this.adjustSelected(1));
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.awaitingRebind) {
        input.cancelKeyCapture();
        this.awaitingRebind = null;
        this.refreshAll();
      } else {
        this.closeSettings();
      }
    });

    this.events.once('shutdown', () => {
      input.cancelKeyCapture();
      this.rowTexts = [];
    });
  }

  private buildRows(): void {
    const stepVol = (key: 'masterVolume' | 'musicVolume' | 'sfxVolume', dir: -1 | 1) => {
      const next = Math.round(Math.max(0, Math.min(1, save.settings[key] + dir * 0.1)) * 10) / 10;
      const updated = save.updateSettings({ [key]: next, muted: false });
      audio.applyVolumes();
      audio.playSfx('ui-hover');
      bus.emit('settings:changed', { settings: updated });
    };

    const stepNum = (
      key: 'controlSensitivity' | 'cameraSensitivity' | 'stickDeadzone',
      dir: -1 | 1,
      step: number,
      min: number,
      max: number,
    ) => {
      const raw = save.settings[key] + dir * step;
      const next = Math.round(Math.max(min, Math.min(max, raw)) * 100) / 100;
      const updated = save.updateSettings({ [key]: next });
      audio.playSfx('ui-hover');
      bus.emit('settings:changed', { settings: updated });
    };

    const shakes: ScreenShakeLevel[] = ['off', 'low', 'full'];
    const deathActions: DeathAction[] = ['ask', 'checkpoint', 'restart'];
    const deathLabel: Record<DeathAction, string> = {
      ask: 'ASK EVERY TIME',
      checkpoint: 'LAST CHECKPOINT',
      restart: 'FROM BEGINNING',
    };
    const speeds: TextSpeedLevel[] = ['normal', 'fast', 'instant'];

    const rebindRow = (label: string, actionKey: keyof KeyBindings): SettingRow => ({
      label,
      getValueText: () =>
        this.awaitingRebind === actionKey
          ? '[ Press any key… ]'
          : `[ ${formatKeyGlyph(save.settings.bindings[actionKey])} ]`,
      onAdjust: () => {
        this.awaitingRebind = actionKey;
        this.refreshAll();
        input.captureNextKey((code) => {
          const updated = save.updateSettings({
            bindings: { ...save.settings.bindings, [actionKey]: code },
          });
          this.awaitingRebind = null;
          audio.playSfx('ui-confirm');
          bus.emit('settings:changed', { settings: updated });
          this.refreshAll();
        });
      },
    });

    this.rows = [
      {
        label: 'Master Volume',
        getValueText: () => sliderText(save.settings.masterVolume, 0, 1, `${Math.round(save.settings.masterVolume * 100)}%`),
        onAdjust: (d) => stepVol('masterVolume', d),
      },
      {
        label: 'Music Volume',
        getValueText: () => sliderText(save.settings.musicVolume, 0, 1, `${Math.round(save.settings.musicVolume * 100)}%`),
        onAdjust: (d) => stepVol('musicVolume', d),
      },
      {
        label: 'SFX Volume',
        getValueText: () => sliderText(save.settings.sfxVolume, 0, 1, `${Math.round(save.settings.sfxVolume * 100)}%`),
        onAdjust: (d) => stepVol('sfxVolume', d),
      },
      {
        label: 'Control Sensitivity',
        getValueText: () =>
          sliderText(save.settings.controlSensitivity, 0.5, 2, `${save.settings.controlSensitivity.toFixed(1)}×`),
        onAdjust: (d) => stepNum('controlSensitivity', d, 0.1, 0.5, 2),
      },
      {
        label: 'Camera Sensitivity',
        getValueText: () =>
          sliderText(save.settings.cameraSensitivity, 0.5, 2, `${save.settings.cameraSensitivity.toFixed(1)}×`),
        onAdjust: (d) => stepNum('cameraSensitivity', d, 0.1, 0.5, 2),
      },
      {
        label: 'Gamepad Stick Deadzone',
        getValueText: () =>
          sliderText(save.settings.stickDeadzone, 0.05, 0.6, `${Math.round(save.settings.stickDeadzone * 100)}%`),
        onAdjust: (d) => stepNum('stickDeadzone', d, 0.05, 0.05, 0.6),
      },
      {
        label: 'On Death, Respawn At',
        getValueText: () => `< ${deathLabel[save.settings.deathAction] ?? 'ASK EVERY TIME'} >`,
        onAdjust: (d) => {
          const cur = deathActions.indexOf(save.settings.deathAction);
          const idx = (Math.max(0, cur) + d + deathActions.length) % deathActions.length;
          const updated = save.updateSettings({ deathAction: deathActions[idx] });
          bus.emit('settings:changed', { settings: updated });
        },
      },
      {
        label: 'Screen Shake',
        getValueText: () => `< ${save.settings.screenShake.toUpperCase()} >`,
        onAdjust: (d) => {
          const idx = (shakes.indexOf(save.settings.screenShake) + d + shakes.length) % shakes.length;
          const updated = save.updateSettings({ screenShake: shakes[idx] });
          bus.emit('settings:changed', { settings: updated });
        },
      },
      {
        label: 'Reduced Motion',
        getValueText: () => (save.settings.reducedMotion ? 'ON' : 'OFF'),
        onAdjust: () => {
          const updated = save.updateSettings({ reducedMotion: !save.settings.reducedMotion });
          bus.emit('settings:changed', { settings: updated });
        },
      },
      {
        label: 'Colour-Blind Hazard Outlines',
        getValueText: () => (save.settings.colorBlindOutlines ? 'ON' : 'OFF'),
        onAdjust: () => {
          const updated = save.updateSettings({
            colorBlindOutlines: !save.settings.colorBlindOutlines,
          });
          bus.emit('settings:changed', { settings: updated });
        },
      },
      {
        label: 'Dialogue Text Speed',
        getValueText: () => `< ${save.settings.textSpeed.toUpperCase()} >`,
        onAdjust: (d) => {
          const idx = (speeds.indexOf(save.settings.textSpeed) + d + speeds.length) % speeds.length;
          const updated = save.updateSettings({ textSpeed: speeds[idx] });
          bus.emit('settings:changed', { settings: updated });
        },
      },
      {
        label: 'Adaptive Pip Hints',
        getValueText: () => (save.settings.hintsEnabled ? 'ON' : 'OFF'),
        onAdjust: () => {
          const updated = save.updateSettings({ hintsEnabled: !save.settings.hintsEnabled });
          bus.emit('settings:changed', { settings: updated });
        },
      },
      {
        label: 'AI Dialogue & Hints (✦)',
        getValueText: () => (save.settings.aiDialogue ? 'ON' : 'OFF'),
        onAdjust: () => {
          const updated = save.updateSettings({ aiDialogue: !save.settings.aiDialogue });
          bus.emit('settings:changed', { settings: updated });
        },
      },
      rebindRow('Rebind: Jump', 'jump'),
      rebindRow('Rebind: Strike', 'strike'),
      rebindRow('Rebind: Primary Ability', 'primary'),
      rebindRow('Rebind: Secondary Ability', 'secondary'),
      rebindRow('Rebind: Dash', 'dash'),
    ];
  }

  private selectRow(idx: number): void {
    if (this.rows.length === 0) return;
    this.selectedIndex = (idx + this.rows.length) % this.rows.length;
    this.refreshAll();
  }

  private adjustSelected(dir: -1 | 1): void {
    if (this.awaitingRebind) return;
    audio.playSfx('ui-confirm');
    this.rows[this.selectedIndex]?.onAdjust(dir);
    this.refreshAll();
  }

  private refreshAll(): void {
    this.rowHighlight?.setY(ROW_Y0 + this.selectedIndex * ROW_H);
    this.rowTexts.forEach((pair, idx) => {
      const active = idx === this.selectedIndex;
      pair.name
        .setText(`${active ? '▶ ' : '  '}${this.rows[idx].label}`)
        .setColor(active ? UI_COLORS.goldHex : UI_COLORS.textHex);
      pair.val
        .setText(this.rows[idx].getValueText())
        .setColor(active ? UI_COLORS.goldHex : UI_COLORS.crystalCyanHex);
    });
  }

  private closeSettings(): void {
    audio.playSfx('ui-back');
    if (this.overlayOnPause) {
      this.scene.stop();
      this.scene.resume(SCENES.PAUSE);
      return;
    }
    router.transitionTo(this, this.returnTo, undefined, 'fade', 130);
  }
}
