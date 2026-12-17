import Phaser from 'phaser';
import { GAME } from '@/config/game';

/**
 * HD presentation layer.
 *
 * All gameplay, layout and physics keep using the 960×540 logical canvas. The real canvas is
 * `RENDER_SCALE` times larger and every camera zooms by the same amount, so vector shapes, text
 * and the hi-res art are drawn at the display's true resolution.
 */

/** True when the browser has no real GPU (virtual machines, blocked drivers, CI). */
export const SOFTWARE_GPU: boolean = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return true;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch {
    return true;
  }
})();

/** `?scale=1` to `?scale=2` overrides the automatic choice. */
export const RENDER_SCALE: number = (() => {
  if (typeof window === 'undefined') return 1;
  const forced = Number(new URLSearchParams(window.location.search).get('scale'));
  if (forced >= 1 && forced <= 2) return forced;
  if (SOFTWARE_GPU) return 1;
  const px = Math.min(
    (window.screen.height * window.devicePixelRatio) / GAME.HEIGHT,
    (window.screen.width * window.devicePixelRatio) / GAME.WIDTH,
  );
  // Clamp to 1080p: beyond that fill-rate costs more than the eye can see.
  return Phaser.Math.Clamp(Math.ceil(px * 4) / 4, 1, 2);
})();

let installed = false;

export function installHd(): void {
  if (installed) return;
  installed = true;

  const managerProto = Phaser.Cameras.Scene2D.CameraManager.prototype;
  const add = managerProto.add;
  managerProto.add = function (this: Phaser.Cameras.Scene2D.CameraManager, ...args) {
    const cam = add.apply(this, args);
    cam.setOrigin(0, 0).setZoom(RENDER_SCALE);
    return cam;
  };

  const factory = Phaser.GameObjects.GameObjectFactory.prototype as unknown as {
    text: (...args: unknown[]) => Phaser.GameObjects.Text;
  };
  const text = factory.text;
  factory.text = function (...args: unknown[]) {
    return text.apply(this, args).setResolution(RENDER_SCALE);
  };

  // Canvas2D fallback (no WebGL): that renderer reads the source rectangle from the logical
  // size, so hand it the real pixel size plus a matching resolution for the duration of the call.
  type BatchSprite = (sprite: unknown, frame: Phaser.Textures.Frame, ...rest: unknown[]) => void;
  const canvasProto = Phaser.Renderer.Canvas.CanvasRenderer.prototype as unknown as {
    batchSprite: BatchSprite;
  };
  const batchSprite = canvasProto.batchSprite;
  canvasProto.batchSprite = function (sprite, frame, ...rest) {
    const hd = (frame.customData as { hd?: number } | undefined)?.hd;
    if (!hd) return batchSprite.call(this, sprite, frame, ...rest);
    const { cutWidth, cutHeight } = frame;
    const resolution = frame.source.resolution;
    frame.cutWidth = cutWidth * hd;
    frame.cutHeight = cutHeight * hd;
    frame.source.resolution = hd;
    batchSprite.call(this, sprite, frame, ...rest);
    frame.cutWidth = cutWidth;
    frame.cutHeight = cutHeight;
    frame.source.resolution = resolution;
  };
}

/**
 * Register a frame cut from a hi-res sheet that behaves as if it were `w`×`h` logical pixels.
 * UVs are computed from the real pixels first; afterwards the size is overridden, so origins,
 * physics bodies and display sizes all stay in game units.
 */
export function addHdFrame(
  texture: Phaser.Textures.Texture,
  name: string | number,
  x: number,
  y: number,
  w: number,
  h: number,
  scale: number,
): void {
  const frame = texture.add(name, 0, x * scale, y * scale, w * scale, h * scale);
  if (frame) setLogicalSize(frame, w, h, scale);
}

export function setLogicalSize(frame: Phaser.Textures.Frame, w: number, h: number, scale: number): void {
  frame.customData = { hd: scale };
  frame.width = w;
  frame.height = h;
  frame.halfWidth = w / 2;
  frame.halfHeight = h / 2;
  frame.centerX = w / 2;
  frame.centerY = h / 2;
  frame.cutWidth = w;
  frame.cutHeight = h;
  const data = (frame as unknown as { data: unknown }).data as {
    cut: { w: number; h: number };
    sourceSize: { w: number; h: number };
    spriteSourceSize: { w: number; h: number };
  };
  data.sourceSize.w = w;
  data.sourceSize.h = h;
  data.spriteSourceSize.w = w;
  data.spriteSourceSize.h = h;
}
