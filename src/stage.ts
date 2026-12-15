import { W, H } from './const';
import { circle, rect, rng } from './gfx';

export interface Stage {
  id: string;
  name: string;
  draw(ctx: CanvasRenderingContext2D, t: number): void;
  thumb(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void;
}

/** A full-screen canvas painted once, on first use (static scenery is expensive; animation is drawn on top). */
function layer(paint: (g: CanvasRenderingContext2D) => void): () => HTMLCanvasElement {
  let c: HTMLCanvasElement | null = null;
  return () => {
    if (!c) {
      c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      paint(c.getContext('2d')!);
    }
    return c;
  };
}

function makeStage(id: string, name: string, draw: Stage['draw']): Stage {
  const still = layer((g) => draw(g, 0)); // thumbnail = the real stage, frozen at frame 0
  return {
    id, name, draw,
    thumb(ctx, x, y, w, h) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(still(), x, y, w, h);
    },
  };
}

/** Horizontal colour bands with a 1px checker dither between them (16-bit style gradient). */
function bands(g: CanvasRenderingContext2D, colors: string[], bh: number) {
  colors.forEach((col, i) => rect(g, 0, i * bh, W, bh, col));
  for (let i = 1; i < colors.length; i++) {
    g.fillStyle = colors[i];
    for (let x = 0; x < W; x += 2) g.fillRect(x + ((i * bh) % 2), i * bh - 1, 1, 1);
  }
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

const chinatownBg = layer((g) => {
  const r = rng(7);
  bands(g, ['#0a0818', '#120c26', '#1c1030', '#2a1238', '#3d163c', '#56203f', '#6a2a40'], 24);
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
});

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

export const chinatown = makeStage('chinatown', 'Chinatown Nights', (ctx, t) => {
  ctx.drawImage(chinatownBg(), 0, 0);
  lanterns(ctx, t);
});

// ---------- Underground Ring: basement fight club ----------

const LAMPS = [96, 192, 288];

const ringBack = layer((g) => {
  const r = rng(21);
  rect(g, 0, 0, W, H, '#121218');
  for (let y = 0; y < 130; y += 6) { // brick wall
    const off = (y / 6) % 2 ? 8 : 0;
    for (let x = -off; x < W; x += 16) rect(g, x + 1, y + 1, 14, 5, r() < 0.5 ? '#22202a' : '#27252f');
  }
  // spray-paint tags: short random walks
  for (const [sx, sy, col] of [[60, 66, '#b03060'], [280, 56, '#30a0b0'], [180, 40, '#c0a030']] as const) {
    let x: number = sx, y: number = sy;
    for (let i = 0; i < 70; i++) {
      x += Math.round((r() - 0.4) * 3); y += Math.round((r() - 0.5) * 3);
      y = Math.max(sy - 10, Math.min(sy + 10, y));
      rect(g, x, y, 2, 2, col);
    }
  }
  // pipes
  rect(g, 0, 10, W, 6, '#3c424a');
  rect(g, 0, 10, W, 2, '#5a626c');
  rect(g, 0, 15, W, 1, '#22262c');
  for (let x = 20; x < W; x += 64) rect(g, x, 9, 3, 8, '#2a2e34');
  for (const px of [30, 350]) { rect(g, px, 0, 6, 130, '#3c424a'); rect(g, px, 0, 2, 130, '#5a626c'); }
  rect(g, 0, 130, W, 54, '#0c0c12'); // dark crowd area
  for (const lx of LAMPS) { // lamp cords and shades
    rect(g, lx, 0, 1, 26, '#08080a');
    rect(g, lx - 6, 26, 13, 3, '#2a4a3a');
    rect(g, lx - 8, 29, 17, 2, '#1f3a2e');
  }
});

const CROWD = (() => {
  const r = rng(5);
  return Array.from({ length: 46 }, (_, i) => ({
    x: (i < 24 ? i * 16 + 6 : (i - 24) * 17 + 14) + Math.round(r() * 6),
    base: i < 24 ? 158 : 170,
    phase: r() * 6.28,
    color: ['#2c2838', '#342e44', '#3a2c2c', '#26302e'][(r() * 4) | 0],
    arms: r() < 0.3,
  }));
})();

function crowd(ctx: CanvasRenderingContext2D, t: number) {
  for (const p of CROWD) {
    const jump = Math.sin(t * 0.15 + p.phase) > 0.55 ? 2 : 0; // cheering
    const y = p.base - jump;
    rect(ctx, p.x - 5, y - 11, 10, 14, p.color);
    circle(ctx, p.x, y - 15, 3, p.color);
    if (p.arms && jump) { rect(ctx, p.x - 6, y - 20, 2, 8, p.color); rect(ctx, p.x + 4, y - 20, 2, 8, p.color); }
  }
}

const ringFront = layer((g) => {
  const r = rng(9);
  // chain-link fence in front of the crowd
  g.fillStyle = 'rgba(130,130,150,0.35)';
  for (let y = 97; y < 176; y++) {
    for (let x = y % 8; x < W; x += 8) g.fillRect(x, y, 1, 1);
    for (let x = (8 - (y % 8)) % 8; x < W; x += 8) g.fillRect(x, y, 1, 1);
  }
  rect(g, 0, 95, W, 2, '#4a4a56');
  for (let x = 0; x < W; x += 96) rect(g, x, 95, 3, 81, '#3a3a46');
  rect(g, 0, 176, W, 8, '#1c2238'); // ring apron
  // mat
  rect(g, 0, 184, W, H - 184, '#2a3458');
  rect(g, 0, 184, W, 2, '#3e4c7a');
  for (let i = 0; i < 260; i++) rect(g, (r() * W) | 0, 186 + ((r() * 38) | 0), 1, 1, r() < 0.5 ? '#26304e' : '#303c64');
  for (let a = 0; a < 6.28; a += 0.01) rect(g, Math.round(W / 2 + Math.cos(a) * 70), Math.round(204 + Math.sin(a) * 10), 1, 1, '#3a4878');
  // corner posts + ropes (behind the fighters)
  for (const px of [6, W - 12]) { rect(g, px, 146, 6, 38, '#8a8a96'); rect(g, px, 146, 6, 8, '#c02030'); }
  [[152, '#d02828'], [162, '#e8e8f0'], [172, '#2848d0']].forEach(([y, col]) => {
    rect(g, 12, y as number, W - 24, 2, col as string);
    rect(g, 12, (y as number) + 2, W - 24, 1, '#0a0a10');
  });
});

function lampLight(ctx: CanvasRenderingContext2D, t: number) {
  LAMPS.forEach((lx, i) => {
    const off = i === 2 && t % 300 < 14 && t % 6 < 3; // one dodgy bulb flickers now and then
    rect(ctx, lx - 2, 31, 5, 2, off ? '#4a4430' : '#fff6c0');
    if (off) return;
    ctx.globalAlpha = 0.09;
    ctx.fillStyle = '#ffe9a0';
    for (let y = 31; y < 184; y += 2) {
      const half = 7 + ((y - 31) / 153) * 55;
      ctx.fillRect(Math.round(lx - half), y, Math.round(half * 2), 2);
    }
    ctx.globalAlpha = 0.6; // dust drifting in the light
    for (let k = 0; k < 6; k++) {
      const dy = (t * 0.2 + k * 29) % 150;
      rect(ctx, lx + Math.sin(t * 0.01 + k * 2) * (8 + dy * 0.3), 34 + dy, 1, 1, '#fff6c0');
    }
    ctx.globalAlpha = 1;
  });
}

const underground = makeStage('underground', 'Underground Ring', (ctx, t) => {
  ctx.drawImage(ringBack(), 0, 0);
  crowd(ctx, t);
  ctx.drawImage(ringFront(), 0, 0);
  lampLight(ctx, t);
});

// ---------- Hell Gate: portal over a lava river ----------

const GATE_X = W / 2;
const PORTAL_Y = 106;

const hellBack = layer((g) => {
  const r = rng(66);
  bands(g, ['#0c0204', '#160406', '#22060a', '#320a0c', '#4a100c', '#6a1a0e', '#8a2a10'], 24);
  for (let i = 0; i < 40; i++) rect(g, (r() * W) | 0, (r() * 70) | 0, 1, 1, '#5a1810'); // ash in the sky
  circle(g, 62, 40, 17, '#ff6a20'); // eclipse
  circle(g, 64, 39, 15, '#120204');
  // two ranges of jagged mountains
  for (let x = 0; x < W; x++) {
    const h1 = 70 + 25 * Math.sin(x * 0.045) + 12 * Math.sin(x * 0.13) + r() * 5 + (x % 37 === 0 ? 25 : 0);
    rect(g, x, 168 - h1, 1, h1, '#1a0608');
    const h2 = 34 + 14 * Math.sin(x * 0.07 + 2) + 6 * Math.sin(x * 0.23) + r() * 3;
    rect(g, x, 168 - h2, 1, h2, '#2a0c0c');
  }
  // the gate: arch of stone between two pillars
  const stone = '#2e1c20', lit = '#46282c', dark = '#1a0e12';
  for (let y = PORTAL_Y - 62; y < 168; y++) {
    const dy = y - PORTAL_Y;
    const outer = dy < 0 ? Math.sqrt(Math.max(0, 62 * 62 - dy * dy)) : 62;
    const inner = dy < 0 ? Math.sqrt(Math.max(0, 44 * 44 - dy * dy)) : 44;
    rect(g, GATE_X - outer, y, outer - inner, 1, stone);
    rect(g, GATE_X + inner, y, outer - inner, 1, stone);
    rect(g, GATE_X - outer, y, 2, 1, lit);
    rect(g, GATE_X + inner, y, 2, 1, dark);
    if (Math.abs(dy) < 44 || dy >= 0) rect(g, GATE_X - inner, y, inner * 2, 1, '#100206'); // portal void
  }
  for (let y = PORTAL_Y - 50; y < 168; y += 9) { // block seams
    rect(g, GATE_X - 62, y, 18, 1, dark);
    rect(g, GATE_X + 44, y, 18, 1, dark);
  }
  // horns
  for (const s of [-1, 1]) {
    for (let k = 0; k < 18; k++) {
      const hx = GATE_X + s * (30 + k * 1.3);
      const hy = PORTAL_Y - 60 - k * 1.6 + (k > 10 ? (k - 10) * 2.2 : 0);
      const w = Math.max(1, 5 - k / 4);
      rect(g, hx - w / 2, hy, w, 3, k > 12 ? '#e0d0b0' : '#a89878');
    }
  }
  // skull keystone
  const sy = PORTAL_Y - 64;
  rect(g, GATE_X - 7, sy - 2, 14, 12, '#120608');
  rect(g, GATE_X - 6, sy - 1, 12, 9, '#c8b89a');
  rect(g, GATE_X - 4, sy + 9, 8, 3, '#c8b89a');
  rect(g, GATE_X - 4, sy + 2, 3, 3, '#200004');
  rect(g, GATE_X + 1, sy + 2, 3, 3, '#200004');
  // obsidian floor
  rect(g, 0, 184, W, H - 184, '#140c10');
  rect(g, 0, 184, W, 1, '#2a1a1e');
  for (let i = 0; i < 18; i++) rect(g, (r() * W) | 0, 186 + ((r() * 36) | 0), 8 + ((r() * 20) | 0), 1, '#1e1418');
});

const CRACKS = (() => {
  const r = rng(13);
  return Array.from({ length: 7 }, () => {
    let x = r() * W, y = 188 + r() * 30;
    return Array.from({ length: 14 }, () => { x += 2 + r() * 3; y += Math.round((r() - 0.5) * 3); return [x | 0, Math.max(186, Math.min(222, y)) | 0]; });
  });
})();

function hellFx(ctx: CanvasRenderingContext2D, t: number) {
  // swirling portal: rings shrink toward the centre
  const cols = ['#ff3010', '#a01030', '#ff8020', '#600a40', '#ff5010', '#3a0620'];
  for (let k = 0; k < 6; k++) {
    const rad = 42 - ((t * 0.25 + k * 7) % 42);
    for (let a = 0; a < 6.28; a += 1.6 / Math.max(rad, 4)) {
      const y = PORTAL_Y + Math.sin(a + t * 0.02) * rad;
      if (y < 168) rect(ctx, GATE_X + Math.cos(a + t * 0.02) * rad, y, 1, 1, cols[k]);
    }
  }
  // glow, then the lava river
  ctx.globalAlpha = 0.18 + 0.05 * Math.sin(t * 0.05);
  rect(ctx, 0, 150, W, 18, '#ff5010');
  ctx.globalAlpha = 1;
  for (let x = 0; x < W; x += 2) {
    const wave = Math.round(170 + Math.sin(x * 0.08 + t * 0.05) * 1.5);
    rect(ctx, x, wave, 2, 184 - wave, '#c02808');
    rect(ctx, x, wave, 2, 1, Math.sin(x * 0.31 + t * 0.09) > 0.85 ? '#ffe060' : '#ff8a20');
  }
  // glowing floor cracks pulse
  ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 0.04);
  for (const crack of CRACKS) for (const [x, y] of crack) rect(ctx, x, y, 2, 1, '#ff5010');
  ctx.globalAlpha = 1;
  // embers rising
  for (let k = 0; k < 34; k++) {
    const y = 184 - ((t * (0.35 + (k % 5) * 0.12) + k * 37) % 170);
    const x = (k * 53 + Math.sin(t * 0.02 + k) * 6 + W) % W;
    rect(ctx, x, y, 1, k % 4 ? 1 : 2, k % 3 ? '#ff8a20' : '#ffe060');
  }
}

const hell = makeStage('hell', 'Hell Gate', (ctx, t) => {
  ctx.drawImage(hellBack(), 0, 0);
  hellFx(ctx, t);
});

export const STAGES: Stage[] = [chinatown, underground, hell];
