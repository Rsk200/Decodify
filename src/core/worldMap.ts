import type Phaser from 'phaser';
import { BIOMES, LAYER_SIZE, type Biome } from '@/art/manifest';
import { setLogicalSize } from '@/core/hd';

export const MAP_W = 960;
export const MAP_H = 372;
/** Horizontal lean of the borders between realms. */
const LEAN = 34;
const COLS = 6;
const SCALE = 1.5;

/** Where each realm's painting looks best (logical x in its layers). */
const VIEW_X: Record<Biome, number> = { forest: 560, cavern: 420, aqueduct: 170, citadel: 90, inferno: 480 };

/**
 * Compose the painted realm map: six leaning windows onto the actual biome scenery. Realms that
 * are still under Umbra's shadow are drained of light; the sixth is sealed in fog.
 */
export function buildWorldMap(scene: Phaser.Scene, lit: readonly boolean[]): string {
  const key = `world-map-${lit.map((l) => (l ? 1 : 0)).join('')}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, MAP_W * SCALE, MAP_H * SCALE);
  if (!tex) return key;
  const ctx = tex.getContext();
  ctx.scale(SCALE, SCALE);
  const colW = MAP_W / COLS;
  const zoom = MAP_H / 540;

  for (let i = 0; i < COLS; i++) {
    const x0 = i * colW;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(i === 0 ? -5 : x0 + LEAN, 0);
    ctx.lineTo(i === COLS - 1 ? MAP_W + 5 : x0 + colW + LEAN, 0);
    ctx.lineTo(i === COLS - 1 ? MAP_W + 5 : x0 + colW - LEAN, MAP_H);
    ctx.lineTo(i === 0 ? -5 : x0 - LEAN, MAP_H);
    ctx.closePath();
    ctx.clip();

    const biome = BIOMES[Math.min(i, BIOMES.length - 1)];
    const fog = i === COLS - 1;
    const bright = !fog && Boolean(lit[i]);
    const dx = x0 - LEAN;
    const dw = colW + LEAN * 2;
    for (const layer of ['sky', 'far', 'mid'] as const) {
      if (fog && layer === 'mid') continue;
      const src = scene.textures.get(`${biome}-${layer}`).getSourceImage() as HTMLImageElement;
      const s = LAYER_SIZE[layer].scale;
      const vx = fog ? 120 : VIEW_X[biome];
      ctx.drawImage(src, vx * s, 0, (dw / zoom) * s, 540 * s, dx, 0, dw, MAP_H);
    }

    if (fog) {
      ctx.fillStyle = 'rgba(38,30,66,0.82)';
      ctx.fillRect(dx, 0, dw, MAP_H);
      for (let k = 0; k < 14; k++) {
        const cx = dx + ((k * 61) % dw);
        const cy = 30 + ((k * 97) % (MAP_H - 40));
        const r = 50 + (k % 4) * 18;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, 'rgba(176,160,226,0.2)');
        g.addColorStop(1, 'rgba(176,160,226,0)');
        ctx.fillStyle = g;
        ctx.fillRect(dx, 0, dw, MAP_H);
      }
    } else if (!bright) {
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = 'rgba(40,40,40,0.85)';
      ctx.fillRect(dx, 0, dw, MAP_H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(12,8,28,0.66)';
      ctx.fillRect(dx, 0, dw, MAP_H);
    }
    ctx.restore();

    if (i > 0) {
      for (const [w, color] of [[7, '#0a0714'], [2.4, '#c9974a'], [0.8, '#ffe6a8']] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x0 + LEAN, 0);
        ctx.lineTo(x0 - LEAN, MAP_H);
        ctx.stroke();
      }
    }
  }

  // Ink the top and bottom so titles and the info card sit cleanly on the painting
  for (const [y0, y1, a0, a1] of [[0, 86, 0.82, 0], [MAP_H - 96, MAP_H, 0, 0.86]] as const) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, `rgba(7,5,18,${a0})`);
    g.addColorStop(1, `rgba(7,5,18,${a1})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, MAP_W, y1 - y0);
  }
  tex.refresh();
  setLogicalSize(tex.get('__BASE'), MAP_W, MAP_H, SCALE);
  return key;
}
