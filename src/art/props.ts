import { blob, disc, glow, line, linear, oval, poly, rgba, shard, type Ctx, type Pt, type Ramp } from './paint';

/**
 * Interactive props, pickups and combat effects (`src/art/props.ts`).
 * Every painter draws inside a `w` × `h` logical-pixel box with its origin top-left.
 */
export interface PropSpec {
  w: number;
  h: number;
  paint: (ctx: Ctx, w: number, h: number) => void;
}

const RAD = Math.PI / 180;
const CRYSTAL: Ramp = ['#f2feff', '#62dcf8', '#1c78b4'];
const STONE: Ramp = ['#8f8bb0', '#4a4669', '#1f1c33'];
const ICE: Ramp = ['#ffffff', '#b2e5fb', '#5b98c9'];
const IRON: Ramp = ['#9aa3c4', '#4a5172', '#1c2036'];

function gem(ctx: Ctx, x: number, y: number, rx: number, ry: number, ramp: Ramp): void {
  poly(ctx, [[x, y - ry], [x + rx, y - ry * 0.18], [x, y + ry], [x - rx, y - ry * 0.18]], ramp[1]);
  poly(ctx, [[x, y - ry], [x + rx, y - ry * 0.18], [x + rx * 0.3, y - ry * 0.1]], ramp[0]);
  poly(ctx, [[x - rx, y - ry * 0.18], [x - rx * 0.3, y - ry * 0.1], [x, y + ry]], ramp[2]);
  poly(ctx, [[x, y - ry], [x - rx * 0.3, y - ry * 0.1], [x + rx * 0.3, y - ry * 0.1]], '#ffffff');
  poly(ctx, [[x + rx, y - ry * 0.18], [x + rx * 0.3, y - ry * 0.1], [x, y + ry]], rgba(ramp[2], 0.55));
}

function slab(ctx: Ctx, x: number, y: number, w: number, h: number, ramp: Ramp): void {
  poly(ctx, [[x + 2, y], [x + w - 2, y], [x + w, y + 2], [x + w, y + h], [x, y + h], [x, y + 2]], linear(ctx, [x, y], [x, y + h], ramp));
  line(ctx, [[x + 2, y + 0.6], [x + w - 2, y + 0.6]], rgba(ramp[0], 0.8), 0.9);
}

function flame(ctx: Ctx, x: number, y: number, s: number): void {
  glow(ctx, x, y - 8 * s, 17 * s, '#ff7a2f', 0.8);
  const f = (k: number, c: string) =>
    blob(ctx, [[x - 7 * s * k, y], [x - 8 * s * k, y - 8 * s * k], [x - 3 * s * k, y - 13 * s * k], [x - 1 * s, y - 21 * s * k], [x + 4 * s * k, y - 13 * s * k], [x + 8 * s * k, y - 9 * s * k], [x + 7 * s * k, y]], c);
  f(1, '#e8431c');
  f(0.74, '#ff8f2b');
  f(0.48, '#ffd968');
  f(0.24, '#fffbe0');
}

function pedestal(ctx: Ctx, cx: number, bottom: number, w: number, h: number, ramp: Ramp): void {
  slab(ctx, cx - w / 2, bottom - h * 0.28, w, h * 0.28, ramp);
  slab(ctx, cx - w * 0.4, bottom - h * 0.48, w * 0.8, h * 0.2, ramp);
  poly(ctx, [[cx - w * 0.24, bottom - h * 0.48], [cx - w * 0.3, bottom - h], [cx + w * 0.3, bottom - h], [cx + w * 0.24, bottom - h * 0.48]], linear(ctx, [cx + w * 0.3, 0], [cx - w * 0.3, 0], ramp));
}

function shrine(ctx: Ctx, lit: boolean): void {
  const ramp: Ramp = lit ? CRYSTAL : ['#8a86a8', '#504c70', '#2a2744'];
  if (lit) glow(ctx, 24, 24, 24, '#5ee7ff', 0.75);
  pedestal(ctx, 24, 72, 34, 28, STONE);
  // Claw brackets
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(24 + s * 9, 45);
    ctx.quadraticCurveTo(24 + s * 20, 34, 24 + s * 12, 20);
    ctx.lineTo(24 + s * 15.5, 33);
    ctx.quadraticCurveTo(24 + s * 14, 42, 24 + s * 4, 46);
    ctx.closePath();
    ctx.fillStyle = linear(ctx, [24 + s * 18, 20], [24, 46], ['#e8c987', '#8a6434', '#3d2917']);
    ctx.fill();
  }
  gem(ctx, 24, 25, 8.5, 18, ramp);
  shard(ctx, 16, 43, 11, 2.2, -112 * RAD, ramp);
  shard(ctx, 32, 43, 11, 2.2, -68 * RAD, ramp);
  for (let i = 0; i < 3; i++) line(ctx, [[19 + i * 5, 60], [21 + i * 5, 57]], lit ? '#8ff4ff' : '#1f1c33', 1.2);
}

function platform(ctx: Ctx, w: number, kind: 'rune' | 'vine' | 'raft'): void {
  if (kind === 'rune') {
    poly(ctx, [[4, 3], [w - 4, 3], [w, 8], [w - 8, 17], [w - 22, 19], [w / 2 + 8, 23.5], [w / 2 - 8, 23.5], [22, 19], [8, 17], [0, 8]], linear(ctx, [0, 3], [0, 23], ['#8c93c0', '#464a74', '#1b1c36']));
    poly(ctx, [[4, 3], [w - 4, 3], [w - 1, 7], [1, 7]], linear(ctx, [0, 3], [0, 7], ['#d5dcf8', '#7d84b4']));
    for (let i = 0; i < 5; i++) line(ctx, [[13 + i * 18, 9], [15 + i * 18, 15]], 'rgba(15,14,34,0.6)', 1);
    line(ctx, [[10, 11.5], [34, 11.5], [w / 2 - 6, 14], [w / 2, 17], [w / 2 + 6, 14], [w - 34, 11.5], [w - 10, 11.5]], '#5ee7ff', 1.3);
    glow(ctx, w / 2, 14, 13, '#5ee7ff', 0.8);
    gem(ctx, w / 2, 13.5, 4, 7, CRYSTAL);
  } else if (kind === 'vine') {
    for (let i = 0; i < 4; i++) {
      const x = 1 + i * 24;
      poly(ctx, [[x, 4 + (i % 2)], [x + 22, 3 + ((i + 1) % 2)], [x + 23, 12], [x + 18, 15], [x + 11, 12.5], [x + 5, 16], [x, 12]], linear(ctx, [0, 3], [0, 16], ['#b98a56', '#6d4527', '#2e1b12']));
      line(ctx, [[x + 3, 7], [x + 19, 6.4]], 'rgba(240,200,140,0.5)', 0.8);
      line(ctx, [[x + 4, 10], [x + 15, 9.6]], 'rgba(30,15,8,0.6)', 0.8);
    }
    for (let i = 0; i < 9; i++) {
      const x = 4 + i * 11;
      const l = 5 + ((i * 7) % 8);
      ctx.beginPath();
      ctx.moveTo(x, 5);
      ctx.quadraticCurveTo(x + 4, 10, x + (i % 2 ? 2 : -2), 11 + l);
      ctx.strokeStyle = '#2f7a44';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      oval(ctx, x + (i % 2 ? 3 : -3), 8 + l * 0.8, 3, 1.5, i, '#5fc66e');
      oval(ctx, x + 3, 4, 4, 1.8, -0.3, '#7fe085');
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const x = 1 + i * 16;
      poly(ctx, [[x, 4], [x + 14.5, 4], [x + 14.5, 14], [x + 12, 17], [x + 2, 17], [x, 14]], linear(ctx, [x + 14, 4], [x, 17], ['#9fc8c4', '#467b86', '#183b4d']));
      line(ctx, [[x + 3, 6], [x + 12, 6]], 'rgba(220,255,250,0.6)', 0.8);
    }
    line(ctx, [[0, 9], [w, 9]], '#e8c987', 2);
    line(ctx, [[0, 9.6], [w, 9.6]], '#6d4527', 0.7);
    for (const x of [10, w - 10]) {
      disc(ctx, x, 9, 4.4, '#6d4527');
      disc(ctx, x, 9, 3, '#7fe0ff');
      disc(ctx, x + 0.8, 8, 1, '#ffffff');
    }
  }
}

export const PROPS = {
  spike: {
    w: 32,
    h: 32,
    paint: (c) => {
      poly(c, [[0, 32], [2, 27], [30, 27], [32, 32]], linear(c, [0, 27], [0, 32], ['#4b3a5e', '#1b1226']));
      for (const [x, h, l] of [[4, 15, -3], [28, 14, 3], [10, 20, -1.5], [22, 19, 2], [16, 24, 0]] as const) {
        poly(c, [[x - 4, 29], [x + l, 29 - h], [x, 29]], '#c7bfe4');
        poly(c, [[x + 4, 29], [x + l, 29 - h], [x, 29]], '#463a68');
        poly(c, [[x + l * 0.75 - 1.2, 29 - h * 0.72], [x + l, 29 - h], [x + l * 0.75 + 1.2, 29 - h * 0.72]], '#ff4d6a');
      }
    },
  },
  stalactite: {
    w: 32,
    h: 40,
    paint: (c) => {
      poly(c, [[2, 0], [30, 0], [26, 9], [22, 12], [20, 24], [16, 40], [12, 23], [9, 12], [5, 8]], linear(c, [28, 0], [4, 30], ['#8f95d6', '#454a8c', '#1a1c44']));
      poly(c, [[16, 2], [24, 4], [19, 20], [16, 39]], 'rgba(190,200,255,0.5)');
      line(c, [[9, 3], [12, 12], [14, 22]], 'rgba(12,12,40,0.7)', 1.3);
      glow(c, 16, 36, 7, '#b48cff', 0.6);
    },
  },
  spring: {
    w: 32,
    h: 32,
    paint: (c) => {
      slab(c, 3, 27, 26, 5, STONE);
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.ellipse(16, 25 - i * 4, 8, 2.6, 0, 0, Math.PI * 2);
        c.strokeStyle = i % 2 ? '#8a6434' : '#e8c987';
        c.lineWidth = 2;
        c.stroke();
      }
      glow(c, 16, 10, 15, '#5ee7ff', 0.6);
      blob(c, [[1, 13], [6, 6], [16, 4], [26, 6], [31, 13], [24, 17], [8, 17]], linear(c, [0, 4], [0, 17], CRYSTAL));
      line(c, [[7, 9], [16, 6.6], [25, 9]], '#ffffff', 1.2);
      for (const x of [11, 16, 21]) poly(c, [[x - 2, 13.5], [x, 10.5], [x + 2, 13.5]], '#0f4a78');
    },
  },
  platform: { w: 96, h: 24, paint: (c, w) => platform(c, w, 'rune') },
  'platform-vine': { w: 96, h: 24, paint: (c, w) => platform(c, w, 'vine') },
  'platform-raft': { w: 96, h: 24, paint: (c, w) => platform(c, w, 'raft') },
  coin: { w: 24, h: 24, paint: (c) => gem(c, 12, 12.5, 7, 11, CRYSTAL) },
  'heart-crystal': {
    w: 28,
    h: 28,
    paint: (c) => {
      const heart = (s: number, col: string | CanvasGradient) =>
        blob(c, [[14, 9 * s + 14 * (1 - s)], [14 - 7 * s, 14 - 11 * s], [14 - 14 * s, 14 - 7 * s], [14 - 12 * s, 14 + 3 * s], [14, 14 + 15 * s], [14 + 12 * s, 14 + 3 * s], [14 + 14 * s, 14 - 7 * s], [14 + 7 * s, 14 - 11 * s]], col);
      heart(1, '#ffd98a');
      heart(0.86, linear(c, [20, 4], [8, 24], ['#ff9aa8', '#f0304f', '#7c0d2c']));
      poly(c, [[9, 6], [13, 10], [10, 16], [5, 11]], 'rgba(255,235,238,0.75)');
      poly(c, [[14, 11], [21, 9], [15, 23]], 'rgba(120,10,40,0.35)');
    },
  },
  'secret-shard': {
    w: 28,
    h: 28,
    paint: (c) => {
      for (let i = 0; i < 8; i++) line(c, [[14, 14], [14 + Math.cos((i * Math.PI) / 4) * 13.5, 14 + Math.sin((i * Math.PI) / 4) * 13.5]], 'rgba(255,220,130,0.5)', 1);
      gem(c, 14, 14, 8, 13, ['#fffbe2', '#ffc94f', '#a8661a']);
      gem(c, 14, 14, 3.4, 6, CRYSTAL);
    },
  },
  'checkpoint-off': { w: 48, h: 72, paint: (c) => shrine(c, false) },
  'checkpoint-on': { w: 48, h: 72, paint: (c) => shrine(c, true) },
  'crystal-node': {
    w: 36,
    h: 36,
    paint: (c) => {
      glow(c, 18, 18, 18, '#5ee7ff', 0.6);
      c.beginPath();
      c.arc(18, 18, 14.5, 0, Math.PI * 2);
      c.strokeStyle = '#e8c987';
      c.lineWidth = 1.6;
      c.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        gem(c, 18 + Math.cos(a) * 14.5, 18 + Math.sin(a) * 14.5, 2, 3, ['#fffbe2', '#ffc94f', '#a8661a']);
      }
      gem(c, 18, 18, 7.5, 12, CRYSTAL);
    },
  },
  'crystal-shrine': {
    w: 72,
    h: 96,
    paint: (c) => {
      glow(c, 36, 38, 36, '#5ee7ff', 0.7);
      pedestal(c, 36, 96, 58, 30, STONE);
      for (const [x, l, a, w] of [[20, 34, -112, 5], [52, 34, -68, 5], [27, 48, -100, 6], [45, 48, -80, 6]] as const) shard(c, x, 70, l, w, a * RAD, CRYSTAL);
      shard(c, 36, 72, 66, 8, -Math.PI / 2, CRYSTAL);
      line(c, [[14, 84], [58, 84]], '#e8c987', 1.6);
      line(c, [[29, 78], [36, 74], [43, 78]], '#8ff4ff', 1.6);
    },
  },
  'water-valve': {
    w: 40,
    h: 40,
    paint: (c) => {
      disc(c, 20, 20, 18, linear(c, [30, 4], [8, 36], ['#e8c987', '#8a6434', '#3d2917']));
      disc(c, 20, 20, 14, linear(c, [28, 8], [10, 34], ['#17486e', '#0a2440']));
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const p: Pt = [20 + Math.cos(a) * 13, 20 + Math.sin(a) * 13];
        line(c, [[20, 20], p], '#d9b27c', 3);
        disc(c, p[0], p[1], 2.4, '#ffe9b0');
      }
      glow(c, 20, 20, 14, '#3fa9ff', 0.9);
      disc(c, 20, 20, 6, '#1f7fd0');
      blob(c, [[20, 13.5], [24, 20], [20, 25.5], [16, 20]], '#bff1ff');
    },
  },
  'firepot-lit': {
    w: 32,
    h: 40,
    paint: (c) => {
      flame(c, 16, 25, 1.05);
      poly(c, [[4, 24], [28, 24], [24, 37], [21, 40], [11, 40], [8, 37]], linear(c, [26, 24], [6, 40], ['#7a5568', '#3a2233', '#150b15']));
      line(c, [[3, 24.5], [29, 24.5]], '#c98a4a', 2.4);
      line(c, [[11, 31], [16, 34], [21, 31]], '#ff7a2f', 1.4);
    },
  },
  'firepot-out': {
    w: 32,
    h: 40,
    paint: (c) => {
      poly(c, [[4, 24], [28, 24], [24, 37], [21, 40], [11, 40], [8, 37]], linear(c, [26, 24], [6, 40], ['#5c7690', '#2b3d54', '#101a28']));
      oval(c, 16, 24, 12, 2.6, 0, '#2f8fc9');
      oval(c, 18, 23.6, 6, 1, 0, '#bff1ff');
      line(c, [[4, 25.4], [28, 25.4]], '#7b96ad', 1.4);
    },
  },
  'hazard-saw': {
    w: 44,
    h: 44,
    paint: (c) => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const p = (r: number, o: number): Pt => [22 + Math.cos(a + o) * r, 22 + Math.sin(a + o) * r];
        poly(c, [p(15, -0.2), p(21.5, 0.14), p(15, 0.3)], i % 2 ? '#dfe6fa' : '#8d97bb');
      }
      disc(c, 22, 22, 16, linear(c, [32, 8], [10, 36], IRON));
      disc(c, 22, 22, 11.5, '#232844');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        line(c, [[22 + Math.cos(a) * 6, 22 + Math.sin(a) * 6], [22 + Math.cos(a) * 10, 22 + Math.sin(a) * 10]], '#ff4d6a', 1.8);
      }
      glow(c, 22, 22, 15, '#ff3f62', 0.7);
      disc(c, 22, 22, 4.4, '#ff6a80');
      disc(c, 23, 21, 1.8, '#ffffff');
    },
  },
  'hazard-saw-frozen': {
    w: 44,
    h: 44,
    paint: (c) => {
      poly(c, [[6, 2], [38, 0], [44, 8], [43, 38], [36, 44], [7, 43], [0, 36], [1, 8]], linear(c, [40, 2], [4, 42], ['#f2fcff', '#8fcdec', '#4f8fc4']));
      c.globalAlpha = 0.35;
      disc(c, 22, 22, 16, '#2b4a78');
      c.globalAlpha = 1;
      poly(c, [[6, 2], [38, 0], [30, 9], [12, 10]], '#ffffff');
      line(c, [[12, 10], [9, 34], [7, 43]], 'rgba(255,255,255,0.7)', 1.2);
      line(c, [[30, 9], [34, 33], [43, 38]], 'rgba(255,255,255,0.5)', 1);
      line(c, [[9, 34], [34, 33]], 'rgba(255,255,255,0.4)', 1);
    },
  },
  'ice-block': {
    w: 40,
    h: 24,
    paint: (c) => {
      poly(c, [[3, 1], [37, 0], [40, 5], [38, 20], [32, 24], [6, 23], [0, 18], [1, 5]], linear(c, [36, 0], [4, 24], ['#f2fcff', '#a4dcf6', '#4f8fc4']));
      poly(c, [[3, 1], [37, 0], [32, 6], [8, 7]], '#ffffff');
      line(c, [[8, 7], [9, 19], [6, 23]], 'rgba(255,255,255,0.7)', 1);
      line(c, [[20, 9], [26, 15], [23, 20]], 'rgba(255,255,255,0.6)', 1);
      for (const x of [9, 18, 27]) poly(c, [[x - 2, 22], [x, 24], [x + 2, 22]], ICE[1]);
    },
  },
  'obsidian-wall': {
    w: 36,
    h: 64,
    paint: (c) => {
      poly(c, [[4, 0], [30, 2], [36, 16], [34, 40], [36, 64], [0, 64], [2, 44], [0, 18]], linear(c, [34, 0], [2, 60], ['#6a4b78', '#2c1a38', '#0d0714']));
      poly(c, [[4, 0], [18, 1], [12, 22], [0, 18]], '#58406a');
      poly(c, [[18, 1], [30, 2], [36, 16], [24, 24], [12, 22]], '#3c2650');
      poly(c, [[12, 22], [24, 24], [18, 46], [2, 44]], '#22122e');
      poly(c, [[24, 24], [36, 16], [34, 40], [18, 46]], '#4a3060');
      const cracks: Pt[] = [[9, 4], [15, 16], [12, 27], [20, 36], [16, 48], [23, 62]];
      glow(c, 16, 32, 24, '#ff7a2f', 0.5);
      line(c, cracks, '#ff6a1f', 2.6);
      line(c, cracks, '#ffe08a', 1);
      line(c, [[15, 16], [27, 12]], '#ff8a2f', 1.3);
      line(c, [[20, 36], [31, 42]], '#ff8a2f', 1.3);
    },
  },
  'brazier-off': { w: 40, h: 56, paint: (c) => brazier(c, false) },
  'brazier-on': { w: 40, h: 56, paint: (c) => brazier(c, true) },
  'ash-barrier': {
    w: 28,
    h: 64,
    paint: (c) => {
      for (let i = 0; i < 7; i++) {
        const y = i * 9.2;
        poly(c, [[2 + (i % 2) * 2, y], [26 - (i % 3), y + 1], [28, y + 6], [24, y + 11], [4, y + 10], [0, y + 5]], linear(c, [26, y], [2, y + 10], ['#8d6258', '#4d2c2c', '#1f1017']));
        line(c, [[5, y + 9.4], [13, y + 8], [23, y + 9.8]], i % 2 ? '#ff7a2f' : '#ffb347', 1.2);
      }
      glow(c, 14, 32, 22, '#ff5a1f', 0.35);
    },
  },
  'guardian-prison': {
    w: 92,
    h: 112,
    paint: (c) => {
      const g = linear(c, [80, 0], [10, 110], [rgba('#ffffff', 0.62), rgba('#9fd8f2', 0.3), rgba('#4d8fc4', 0.6)]);
      poly(c, [[46, 0], [74, 20], [84, 62], [70, 108], [22, 108], [8, 62], [18, 20]], g);
      poly(c, [[46, 0], [74, 20], [52, 34]], rgba('#ffffff', 0.5));
      poly(c, [[46, 0], [18, 20], [52, 34]], rgba('#d8f4ff', 0.3));
      poly(c, [[18, 20], [8, 62], [28, 70]], rgba('#ffffff', 0.22));
      poly(c, [[74, 20], [84, 62], [66, 72]], rgba('#ffffff', 0.34));
      for (const pts of [[[46, 0], [52, 34], [28, 70], [22, 108]], [[52, 34], [66, 72], [70, 108]], [[18, 20], [52, 34], [74, 20]], [[8, 62], [28, 70], [66, 72], [84, 62]]] as Pt[][]) {
        line(c, pts, 'rgba(255,255,255,0.6)', 1.1);
      }
      line(c, [[46, 0], [74, 20], [84, 62], [70, 108], [22, 108], [8, 62], [18, 20], [46, 0]], 'rgba(255,255,255,0.92)', 2);
      for (const [x, a, l] of [[12, -124, 26], [80, -56, 26], [24, -104, 20], [68, -76, 18]] as const) shard(c, x, 110, l, 4, a * RAD, ['#ffffff', '#c9e9f6', '#7fb2d4']);
    },
  },
  goal: {
    w: 88,
    h: 128,
    paint: (c) => {
      glow(c, 44, 60, 50, '#5ee7ff', 0.5);
      // Portal light
      const g = c.createRadialGradient(44, 66, 4, 44, 66, 42);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.25, '#b9f6ff');
      g.addColorStop(0.7, 'rgba(46,150,220,0.85)');
      g.addColorStop(1, 'rgba(30,70,160,0.65)');
      oval(c, 44, 70, 25, 47, 0, g);
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.ellipse(44, 70, 22 - i * 5, 43 - i * 10, i * 0.22, 0.4 + i, 3.6 + i);
        c.strokeStyle = `rgba(255,255,255,${0.3 + i * 0.12})`;
        c.lineWidth = 1.6;
        c.stroke();
      }
      // Carved arch
      c.beginPath();
      c.moveTo(6, 124);
      c.lineTo(9, 58);
      c.quadraticCurveTo(13, 14, 44, 10);
      c.quadraticCurveTo(75, 14, 79, 58);
      c.lineTo(82, 124);
      c.lineTo(66, 124);
      c.lineTo(66, 62);
      c.quadraticCurveTo(62, 28, 44, 25);
      c.quadraticCurveTo(26, 28, 22, 62);
      c.lineTo(22, 124);
      c.closePath();
      c.fillStyle = linear(c, [78, 10], [8, 120], ['#a7a3cb', '#54507a', '#211e3a']);
      c.fill();
      for (let i = 0; i < 7; i++) {
        const a = Math.PI + (i + 0.5) * (Math.PI / 7);
        line(c, [[44 + Math.cos(a) * 24, 60 + Math.sin(a) * 36], [44 + Math.cos(a) * 34, 60 + Math.sin(a) * 48]], 'rgba(20,18,40,0.7)', 1.4);
      }
      for (const y of [74, 92, 110]) {
        for (const s of [-1, 1]) {
          line(c, [[44 + s * 23, y], [44 + s * 36, y]], 'rgba(20,18,40,0.65)', 1.3);
          gem(c, 44 + s * 29.5, y + 8, 2.6, 4.6, CRYSTAL);
        }
      }
      slab(c, 0, 118, 88, 10, STONE);
      gem(c, 44, 14, 8, 14, CRYSTAL);
      for (const s of [-1, 1]) shard(c, 44 + s * 8, 18, 15, 3, (-90 + s * 42) * RAD, ['#fff2c8', '#e0a03c', '#7a4c1a']);
    },
  },
  particle: {
    w: 8,
    h: 8,
    paint: (c) => {
      const g = c.createRadialGradient(4, 4, 0, 4, 4, 4);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 8, 8);
    },
  },
  glow: {
    w: 128,
    h: 128,
    paint: (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (const [s, a] of [[0, 0.9], [0.15, 0.55], [0.35, 0.24], [0.65, 0.07], [1, 0]]) g.addColorStop(s, `rgba(255,255,255,${a})`);
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    },
  },
  'fx-shard': { w: 8, h: 14, paint: (c) => gem(c, 4, 7, 3.2, 7, ['#ffffff', '#e6eefc', '#a9b7d6']) },
  'fx-leaf': {
    w: 12,
    h: 8,
    paint: (c) => {
      blob(c, [[0, 4], [5, 0], [12, 3], [7, 8]], '#ffffff');
      line(c, [[1, 4], [10, 3.4]], 'rgba(0,0,0,0.25)', 0.7);
    },
  },
  'fx-streak': {
    w: 64,
    h: 4,
    paint: (c) => {
      c.fillStyle = linear(c, [0, 0], [64, 0], ['rgba(255,255,255,0)', 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0)']);
      c.fillRect(0, 1, 64, 2);
    },
  },
  'fx-ring': {
    w: 96,
    h: 96,
    paint: (c) => {
      const g = c.createRadialGradient(48, 48, 30, 48, 48, 48);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.62, 'rgba(255,255,255,0.28)');
      g.addColorStop(0.82, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      disc(c, 48, 48, 48, g);
    },
  },
  /** Crescent blade wake, opening to the right. */
  'fx-slash': {
    w: 112,
    h: 112,
    paint: (c) => {
      for (const [r, inner, a] of [[54, 22, 0.28], [52, 12, 0.6], [51, 6, 1]] as const) {
        c.beginPath();
        c.arc(54, 56, r, -1.5, 1.15);
        c.arc(54 - inner * 0.75, 56 + inner * 0.06, r - inner * 0.35, 1.0, -1.38, true);
        c.closePath();
        c.fillStyle = `rgba(255,255,255,${a})`;
        c.fill();
      }
    },
  },
  'fx-bolt': {
    w: 48,
    h: 20,
    paint: (c) => {
      c.fillStyle = linear(c, [0, 0], [38, 0], ['rgba(255,255,255,0)', 'rgba(255,255,255,0.85)']);
      c.beginPath();
      c.moveTo(0, 10);
      c.quadraticCurveTo(26, 1, 38, 2);
      c.quadraticCurveTo(48, 10, 38, 18);
      c.quadraticCurveTo(26, 19, 0, 10);
      c.fill();
      disc(c, 38, 10, 6, '#ffffff');
    },
  },
  'fx-orb': {
    w: 28,
    h: 28,
    paint: (c) => {
      const g = c.createRadialGradient(14, 14, 1, 14, 14, 14);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.3, '#ff9ab0');
      g.addColorStop(0.55, '#b02a8a');
      g.addColorStop(0.75, 'rgba(70,20,130,0.75)');
      g.addColorStop(1, 'rgba(50,10,110,0)');
      disc(c, 14, 14, 14, g);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        shard(c, 14 + Math.cos(a) * 5, 14 + Math.sin(a) * 5, 8, 1.6, a + 0.5, ['#ffd3e0', '#7a2bb0', '#1d0a38']);
      }
      disc(c, 14, 14, 4.4, '#ffffff');
    },
  },
  heart: {
    w: 24,
    h: 22,
    paint: (c) => {
      blob(c, [[12, 7], [7, 0], [0, 3], [1, 12], [12, 22], [23, 12], [24, 3], [17, 0]], linear(c, [18, 0], [6, 20], ['#ff9aa8', '#ee2f4e', '#7c0d2c']));
      poly(c, [[6, 4], [10, 7], [7, 12], [4, 9]], 'rgba(255,240,242,0.8)');
    },
  },
  'heart-empty': {
    w: 24,
    h: 22,
    paint: (c) => {
      blob(c, [[12, 7], [7, 0], [0, 3], [1, 12], [12, 22], [23, 12], [24, 3], [17, 0]], 'rgba(160,150,200,0.55)');
      blob(c, [[12, 9], [8, 3], [3, 5], [4, 12], [12, 19], [20, 12], [21, 5], [16, 3]], '#15122a');
    },
  },
  'ico-slash': { w: 32, h: 32, paint: (c) => { shard(c, 7, 25, 25, 3.4, -45 * RAD, ICE); line(c, [[6, 19], [13, 26]], '#e8c987', 2.4); line(c, [[4, 28], [9, 23]], '#8a6434', 2.6); } },
  'ico-dash': {
    w: 32,
    h: 32,
    paint: (c) => {
      for (const [y, x, a] of [[9, 3, 0.5], [16, 0, 0.8], [23, 5, 0.5]]) line(c, [[x, y], [x + 12, y]], `rgba(255,255,255,${a})`, 2.2);
      poly(c, [[14, 6], [31, 16], [14, 26], [19, 16]], '#ffffff');
    },
  },
  'ico-wave': {
    w: 32,
    h: 32,
    paint: (c) => {
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(2, 10 + i * 7);
        c.bezierCurveTo(10, 0 + i * 7, 18, 18 + i * 7, 30, 7 + i * 7);
        c.strokeStyle = `rgba(255,255,255,${1 - i * 0.25})`;
        c.lineWidth = 3;
        c.lineCap = 'round';
        c.stroke();
      }
    },
  },
  'ico-bubble': {
    w: 32,
    h: 32,
    paint: (c) => {
      c.beginPath();
      c.arc(16, 16, 12, 0, Math.PI * 2);
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2.6;
      c.stroke();
      c.beginPath();
      c.arc(16, 16, 8, 3.4, 4.6);
      c.stroke();
      disc(c, 27, 6, 2.6, '#ffffff');
    },
  },
  'ico-freeze': {
    w: 32,
    h: 32,
    paint: (c) => {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + Math.PI / 2;
        const p = (r: number, o = 0): Pt => [16 + Math.cos(a + o) * r, 16 + Math.sin(a + o) * r];
        line(c, [[16, 16], p(13)], '#ffffff', 2.4);
        line(c, [p(12, 0.36), p(8), p(12, -0.36)], '#ffffff', 1.8);
      }
    },
  },
  'ico-block': {
    w: 32,
    h: 32,
    paint: (c) => {
      poly(c, [[16, 3], [29, 10], [16, 17], [3, 10]], '#ffffff');
      poly(c, [[3, 12], [15, 18.6], [15, 30], [3, 23]], 'rgba(255,255,255,0.7)');
      poly(c, [[29, 12], [17, 18.6], [17, 30], [29, 23]], 'rgba(255,255,255,0.45)');
    },
  },
  'ico-fire': {
    w: 32,
    h: 32,
    paint: (c) => {
      blob(c, [[6, 26], [3, 16], [10, 11], [13, 0], [20, 9], [27, 12], [28, 22], [22, 31], [12, 31]], '#ffffff');
      blob(c, [[12, 27], [10, 21], [15, 14], [20, 20], [21, 27], [16, 30]], 'rgba(20,10,20,0.65)');
    },
  },
  'ico-aura': {
    w: 32,
    h: 32,
    paint: (c) => {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        poly(c, [[16 + Math.cos(a - 0.25) * 9, 16 + Math.sin(a - 0.25) * 9], [16 + Math.cos(a) * 15.5, 16 + Math.sin(a) * 15.5], [16 + Math.cos(a + 0.25) * 9, 16 + Math.sin(a + 0.25) * 9]], '#ffffff');
      }
      disc(c, 16, 16, 6, '#ffffff');
    },
  },
} satisfies Record<string, PropSpec>;

function brazier(c: Ctx, lit: boolean): void {
  if (lit) flame(c, 20, 26, 1.15);
  for (const s of [-1, 1]) line(c, [[20 + s * 2, 34], [20 + s * 12, 55]], '#2b1d26', 3.4);
  line(c, [[20, 34], [20, 55]], '#5d4454', 3);
  poly(c, [[3, 24], [37, 24], [31, 34], [25, 38], [15, 38], [9, 34]], linear(c, [34, 24], [6, 38], ['#b98a56', '#5c3a2c', '#21131a']));
  line(c, [[2, 24.4], [38, 24.4]], '#e8b26a', 2.6);
  for (const x of [12, 20, 28]) poly(c, [[x - 2.4, 28], [x, 32], [x + 2.4, 28]], lit ? '#ffcf6b' : '#8a6434');
  if (!lit) for (let i = 0; i < 4; i++) oval(c, 11 + i * 6, 22.6, 4, 2, 0, '#1b1219');
}

export type PropId = keyof typeof PROPS;
export const PROP_SCALE = 4;

/** Simple shelf packing so every prop shares one atlas. Deterministic for game + bake tool. */
export function propLayout(): { w: number; h: number; at: Record<PropId, { x: number; y: number }> } {
  const ids = (Object.keys(PROPS) as PropId[]).sort((a, b) => PROPS[b].h - PROPS[a].h);
  const W = 512;
  const pad = 2;
  let x = pad;
  let y = pad;
  let shelf = 0;
  const at = {} as Record<PropId, { x: number; y: number }>;
  for (const id of ids) {
    const p = PROPS[id];
    if (x + p.w + pad > W) {
      x = pad;
      y += shelf + pad;
      shelf = 0;
    }
    at[id] = { x, y };
    x += p.w + pad;
    shelf = Math.max(shelf, p.h);
  }
  return { w: W, h: y + shelf + pad, at };
}
