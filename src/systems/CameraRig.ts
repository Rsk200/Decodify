import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { TUNING } from '@/config/physics';
import { save } from '@/systems/SaveManager';

export interface CameraTarget {
  x: number;
  y: number;
  direction: number;
  velocityY: number;
}

/**
 * Gameplay camera. Phaser's built-in follow assumes a centred camera origin, which the HD zoom
 * layer does not use, so this rig does the job in logical pixels: look-ahead, a vertical dead
 * band so small hops do not bob the view, world clamping, and an optional second point of
 * interest (boss framing).
 */
export class CameraRig {
  private x = 0;
  private y = 0;
  private lead = 0;

  constructor(
    private readonly cam: Phaser.Cameras.Scene2D.Camera,
    private readonly worldW: number,
    private readonly worldH: number,
  ) {}

  snapTo(t: CameraTarget): void {
    this.lead = t.direction * TUNING.cameraLookAheadPx;
    this.x = t.x + this.lead - GAME.WIDTH / 2;
    this.y = t.y - GAME.HEIGHT / 2;
    this.apply();
  }

  update(t: CameraTarget, delta: number, interestX?: number): void {
    const frames = Math.min(delta, 50) / 16.67;
    const sens = save.settings.cameraSensitivity ?? 1;
    const lerp = Phaser.Math.Clamp(TUNING.cameraLerp * sens, 0.02, 1);
    const ease = 1 - Math.pow(1 - lerp, frames);

    this.lead += (t.direction * TUNING.cameraLookAheadPx - this.lead) * (1 - Math.pow(0.95, frames));
    let focusX = t.x + this.lead;
    if (interestX !== undefined) focusX = t.x * 0.55 + interestX * 0.45;
    this.x += (focusX - GAME.WIDTH / 2 - this.x) * ease;

    const wantY = t.y - GAME.HEIGHT / 2;
    const band = t.velocityY > 420 ? 0 : 42;
    const off = wantY - this.y;
    if (Math.abs(off) > band) this.y += (off - Math.sign(off) * band) * ease;
    this.apply();
  }

  private apply(): void {
    this.x = Phaser.Math.Clamp(this.x, 0, Math.max(0, this.worldW - GAME.WIDTH));
    this.y = Phaser.Math.Clamp(this.y, 0, Math.max(0, this.worldH - GAME.HEIGHT));
    this.cam.setScroll(this.x, this.y);
  }
}
