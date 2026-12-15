import { W, H } from './const';
import { circle, rect, rng } from './gfx';

export interface Stage {
  name: string;
  locked: boolean;
  draw(ctx: CanvasRenderingContext2D, t: number): void;
  thumb(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void;
}

function shopfront(g: CanvasRenderingContext2D, x: number, w: number, sign: string, r: () => number) {
  const top = 104;
  rect(g, x, top, w, 184 - top, '#3a1822');
  rect(g, x, top, w, 3, '#1f6a5a'); // tiled eave
  rect(g, x, top + 3, w, 1, '#123f36');
  // upper windows
  for (let wx = x + 6; wx < x + w - 10; wx += 16) {
    const lit = r() < 0.6;
    rect(g, wx, top + 10, 10, 12, lit ? '#f0b860' : '#24121a');
    rect(g, wx + 4, top + 10, 1, 12, '#3a1822');
    rect(g, wx, top + 15, 10, 1, '#3a1822');
  }
  // shop sign
  rect(g, x + 6, top + 28, w - 12, 12, '#d8a830');
  rect(g, x + 7, top + 29, w - 14, 10, sign);
  for (let sx = x + 12; sx < x + w - 14; sx += 8) rect(g, sx, top + 31, 4, 6, '#f3d060');
  // shop window + door
  rect(g, x + 6, top + 46, w - 30, 34, '#f0a040');
  for (let sx = x + 6; sx < x + w - 24; sx += 8) rect(g, sx, top + 46, 1, 34, '#5a2818');
  rect(g, x + w - 20, top + 50, 12, 30, '#1c0c10');
  // vertical hanging sign
  rect(g, x + w - 4, top + 8, 4, 30, '#c02030');
}

function gate(g: CanvasRenderingContext2D, cx: number) {
  const red = '#b0202a', dark = '#6e1018';
  for (const px of [cx - 46, cx + 38]) {
    rect(g, px, 100, 8, 84, red);
    rect(g, px + 6, 100, 2, 84, dark);
    rect(g, px - 2, 176, 12, 8, '#6a6070'); // stone base
  }
  rect(g, cx - 58, 116, 116, 5, red);
  rect(g, cx - 58, 120, 116, 1, dark);
  rect(g, cx - 62, 100, 124, 6, red);
  rect(g, cx - 62, 105, 124, 1, dark);
  // plaque
  rect(g, cx - 13, 104, 26, 14, '#d8a830');
  rect(g, cx - 11, 106, 22, 10, '#8c1420');
  for (let i = 0; i < 3; i++) rect(g, cx - 8 + i * 6, 108, 4, 6, '#f3d060');
  // tiered roof with upturned eaves
  for (let i = 0; i < 13; i++) {
    const w = 132 - i * 5;
    rect(g, cx - w / 2, 99 - i, w, 1, i % 3 === 0 ? '#2f8f78' : '#1f6a5a');
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) rect(g, cx + s * (66 + i) - (s < 0 ? 1 : 0), 99 - i, 1, 1, '#2f8f78');
  }
  rect(g, cx - 34, 85, 68, 2, '#d8a830'); // ridge
  circle(g, cx, 83, 3, '#d8a830');
}

function paintBackground(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const r = rng(7);

  // night sky in bands with a 1px dither between them (classic 16-bit gradient)
  const sky = ['#0a0818', '#120c26', '#1c1030', '#2a1238', '#3d163c', '#56203f', '#6a2a40'];
  const bh = 24;
  sky.forEach((col, i) => rect(g, 0, i * bh, W, bh, col));
  for (let i = 1; i < sky.length; i++) {
    g.fillStyle = sky[i];
    for (let x = 0; x < W; x += 2) g.fillRect(x + ((i * bh) % 2), i * bh - 1, 1, 1);
  }
  for (let i = 0; i < 80; i++) rect(g, (r() * W) | 0, (r() * 90) | 0, 1, 1, r() < 0.3 ? '#ffffff' : '#8a86b8');

  circle(g, 318, 38, 13, '#f3e6b0');
  circle(g, 313, 34, 3, '#dccb8e');
  circle(g, 322, 44, 2, '#dccb8e');

  // distant skyline with lit windows
  let x = 0;
  while (x < W) {
    const bw = (14 + r() * 26) | 0;
    const top = 170 - ((40 + r() * 60) | 0);
    rect(g, x, top, bw, 190 - top, '#1a1030');
    for (let wy = top + 4; wy < 176; wy += 6)
      for (let wx = x + 3; wx < x + bw - 3; wx += 5)
        if (r() < 0.22) rect(g, wx, wy, 2, 2, r() < 0.7 ? '#e8a838' : '#c0503a');
    x += bw + ((r() * 3) | 0);
  }

  shopfront(g, 0, 112, '#b01828', r);
  shopfront(g, W - 112, 112, '#1a6a50', r);
  gate(g, W / 2);

  // street: curb + stone tiles
  rect(g, 0, 184, W, 3, '#4a4250');
  rect(g, 0, 187, W, H - 187, '#2b2630');
  const rows = [192, 199, 208, 220];
  rows.forEach((y, i) => {
    rect(g, 0, y, W, 1, '#3a3440');
    const step = 24 + i * 8;
    for (let tx = (i * 11) % step; tx < W; tx += step) rect(g, tx, i === 0 ? 187 : rows[i - 1], 1, y - (i === 0 ? 187 : rows[i - 1]), '#3a3440');
  });
  return c;
}

let bg: HTMLCanvasElement | null = null;

function lanterns(ctx: CanvasRenderingContext2D, t: number) {
  const sagY = (x: number) => 50 + 14 * (1 - ((x - W / 2) / (W / 2)) ** 2);
  ctx.fillStyle = '#140a10';
  for (let x = 0; x < W; x++) ctx.fillRect(x, Math.round(sagY(x)), 1, 1);
  for (let i = 0; i < 8; i++) {
    const hx = 24 + i * 48;
    const sway = Math.round(Math.sin(t * 0.04 + i * 1.3) * 1.5);
    const top = Math.round(sagY(hx)) + 1;
    const lx = hx + sway;
    rect(ctx, hx, top, 1, 4, '#140a10');
    ctx.globalAlpha = 0.14 + 0.04 * Math.sin(t * 0.1 + i);
    circle(ctx, lx, top + 11, 11, '#ff6a30');
    ctx.globalAlpha = 1;
    rect(ctx, lx - 2, top + 4, 5, 2, '#d8a830');
    for (let dy = 0; dy < 10; dy++) {
      const half = [2, 3, 4, 4, 4, 4, 4, 4, 3, 2][dy];
      rect(ctx, lx - half, top + 6 + dy, half * 2 + 1, 1, dy < 3 ? '#e83a30' : '#c41e24');
    }
    rect(ctx, lx, top + 6, 1, 10, '#8c1018');
    rect(ctx, lx - 2, top + 16, 5, 2, '#d8a830');
    rect(ctx, lx, top + 18, 1, 4, '#f3d060');
  }
}

export const chinatown: Stage = {
  name: 'Chinatown Nights',
  locked: false,
  draw(ctx, t) {
    bg ??= paintBackground();
    ctx.drawImage(bg, 0, 0);
    lanterns(ctx, t);
  },
  thumb(ctx, x, y, w, h) {
    bg ??= paintBackground();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bg, x, y, w, h);
  },
};

// Coming-soon stages: only a preview exists so far.
const underground: Stage = {
  name: 'Underground Ring',
  locked: true,
  draw() {},
  thumb(ctx, x, y, w, h) {
    rect(ctx, x, y, w, h, '#16161c');
    ctx.fillStyle = '#34343e'; // chain-link fence: two sets of diagonals
    for (let j = 0; j < h - 14; j++) {
      for (let i = j % 6; i < w; i += 6) ctx.fillRect(x + i, y + j, 1, 1);
      for (let i = (6 - (j % 6)) % 6; i < w; i += 6) ctx.fillRect(x + i, y + j, 1, 1);
    }
    rect(ctx, x + w / 2 - 1, y, 2, 10, '#444');
    circle(ctx, x + w / 2, y + 12, 3, '#ffe890'); // hanging bulb
    rect(ctx, x, y + h - 14, w, 14, '#3a2c24');
    [h - 30, h - 24, h - 18].forEach((ry, i) => rect(ctx, x + 6, y + ry, w - 12, 1, ['#c02020', '#e0e0e0', '#2040c0'][i]));
    rect(ctx, x + 5, y + h - 32, 2, 18, '#888');
    rect(ctx, x + w - 7, y + h - 32, 2, 18, '#888');
  },
};

const hell: Stage = {
  name: 'Hell Gate',
  locked: true,
  draw() {},
  thumb(ctx, x, y, w, h) {
    ['#1a0404', '#2e0806', '#4a0c08', '#6a1408'].forEach((c, i) => rect(ctx, x, y + (i * h) / 4, w, h / 4 + 1, c));
    for (let i = 0; i < w; i += 9) { // black spires
      const sh = 10 + ((i * 7) % 17);
      for (let k = 0; k < sh; k++) rect(ctx, x + i + k / 4, y + h - 14 - k, Math.max(1, 5 - k / 3), 1, '#0a0202');
    }
    rect(ctx, x, y + h - 14, w, 14, '#ff6010');
    for (let i = 0; i < w; i += 4) rect(ctx, x + i, y + h - 16 - ((i * 13) % 5), 2, 3, '#ffb020'); // flames
    rect(ctx, x, y + h - 6, w, 6, '#c02008');
  },
};

export const STAGES: Stage[] = [chinatown, underground, hell];
