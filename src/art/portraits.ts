import { drawCreatureFrame, drawUmbraPose } from './creatures';
import { drawGuardianPose, type GuardianLook } from './guardians';
import { createCanvas, linear, type Ctx } from './paint';
import { CLIPS } from './rig';

/**
 * Cut-in art painted at high resolution: framed dialogue portraits and full-body splashes.
 */
export const PORTRAIT = { size: 36, scale: 8 } as const;
export const SPLASH = { w: 150, h: 120, feetY: 110, scale: 6 } as const;
export const UMBRA_SPLASH_SCALE = 4;

export const PORTRAITS = ['arin', 'arin-shard', 'arin-awakened', 'aqua', 'frost', 'ember', 'umbra', 'lumen', 'pip'] as const;
export type PortraitId = (typeof PORTRAITS)[number];

const LOOK: Partial<Record<PortraitId, GuardianLook>> = {
  arin: 'wanderer',
  'arin-shard': 'shardbound',
  'arin-awakened': 'awakened',
  aqua: 'aqua',
  frost: 'frost',
  ember: 'ember',
};
const BG: Record<PortraitId, [string, string]> = {
  arin: ['#1f6f86', '#0a1a30'],
  'arin-shard': ['#2689b0', '#0b1c3c'],
  'arin-awakened': ['#58c4e8', '#16245a'],
  aqua: ['#1c6fc0', '#081c40'],
  frost: ['#4c7fb8', '#13254a'],
  ember: ['#a8401c', '#2a0a12'],
  umbra: ['#5a1f6e', '#0c0416'],
  lumen: ['#6a58b0', '#17123a'],
  pip: ['#2a7fa8', '#0c1f3c'],
};

function frame(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(6, 1);
  ctx.lineTo(30, 1);
  ctx.lineTo(35, 6);
  ctx.lineTo(35, 30);
  ctx.lineTo(30, 35);
  ctx.lineTo(6, 35);
  ctx.lineTo(1, 30);
  ctx.lineTo(1, 6);
  ctx.closePath();
}

export function paintPortrait(id: PortraitId): HTMLCanvasElement {
  const { size, scale } = PORTRAIT;
  const { canvas, ctx } = createCanvas(size * scale, size * scale);
  const inner = createCanvas(size * scale, size * scale);
  const g = inner.ctx.createRadialGradient(170, 110, 10, 150, 150, 210);
  g.addColorStop(0, BG[id][0]);
  g.addColorStop(1, BG[id][1]);
  inner.ctx.fillStyle = g;
  inner.ctx.fillRect(0, 0, 288, 288);
  const look = LOOK[id];
  if (look) drawGuardianPose(inner.ctx, look, CLIPS.idle[0], 112, id === 'arin-awakened' || id === 'frost' ? 735 : 725, 10);
  else if (id === 'umbra') drawUmbraPose(inner.ctx, 'idle', 0.1, 136, 438, 4.3);
  else if (id === 'lumen') drawCreatureFrame(inner.ctx, 'npc-cavern', 1, 134, 560, 7.6);
  else drawCreatureFrame(inner.ctx, 'pip', 1, 144, 150, 9);

  ctx.save();
  ctx.scale(scale, scale);
  frame(ctx);
  ctx.clip();
  ctx.drawImage(inner.canvas, 0, 0, size, size);
  ctx.fillStyle = linear(ctx, [0, 22], [0, 36], ['rgba(5,4,14,0)', 'rgba(5,4,14,0.7)']);
  ctx.fillRect(0, 0, size, size);
  ctx.restore();
  ctx.save();
  ctx.scale(scale, scale);
  frame(ctx);
  ctx.strokeStyle = '#120c1e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = linear(ctx, [30, 0], [4, 36], ['#ffe9a6', '#c08a34', '#6d4420']);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
  return canvas;
}

export function paintSplash(look: GuardianLook): HTMLCanvasElement {
  const { w, h, feetY, scale } = SPLASH;
  const { canvas, ctx } = createCanvas(w * scale, h * scale);
  drawGuardianPose(ctx, look, CLIPS.heroic[0], (w / 2) * scale, feetY * scale, scale);
  return canvas;
}

