// Pixel drawing helpers + a 3x5 bitmap font (canvas text is blurry at this resolution).

const GLYPHS: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '111101101101111', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010',
  '8': '111101111101111', '9': '111101111001110',
  ' ': '000000000000000', '_': '000000000000111', '!': '010010010000010', '.': '000000000000010', ',': '000000000010100',
  ':': '000010000010000', ';': '000010000010100', '-': '000000111000000', '/': '001001010100100', '<': '001010100010001',
  '>': '100010001010100', '?': '110001010000010', "'": '010010000000000', '"': '101101000000000', '(': '010100100100010',
  ')': '010001001001010', '+': '000010111010000', '%': '101001010100101', '=': '000111000111000',
};

export interface TextOpts {
  size?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
  shadow?: string | null;
}

export const textWidth = (s: string, size = 1) => Math.max(0, s.length * 4 - 1) * size;

function glyphs(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number) {
  for (let i = 0; i < s.length; i++) {
    const g = GLYPHS[s[i]] ?? GLYPHS['?'];
    for (let p = 0; p < 15; p++) {
      if (g[p] === '1') ctx.fillRect(x + (i * 4 + (p % 3)) * size, y + Math.floor(p / 3) * size, size, size);
    }
  }
}

// Each distinct label is drawn once into a small canvas and reused: one drawImage per label
// instead of a fillRect per font pixel (menus have thousands of those every frame).
const textCache = new Map<string, HTMLCanvasElement>();

function textImage(s: string, size: number, color: string, shadow: string | null) {
  const key = `${s}\u0000${size}\u0000${color}\u0000${shadow}`;
  let c = textCache.get(key);
  if (c) return c;
  if (textCache.size > 600) textCache.clear(); // labels with live numbers keep changing
  const off = shadow ? Math.max(1, Math.round(size / 3)) : 0; // full-size offsets make big text unreadable
  c = document.createElement('canvas');
  c.width = Math.max(1, textWidth(s, size) + off);
  c.height = 5 * size + off;
  const g = c.getContext('2d')!;
  if (shadow) { g.fillStyle = shadow; glyphs(g, s, off, off, size); }
  g.fillStyle = color;
  glyphs(g, s, 0, 0, size);
  textCache.set(key, c);
  return c;
}

export function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, o: TextOpts = {}) {
  const s = str.toUpperCase();
  if (!s.trim()) return;
  const size = o.size ?? 1;
  const w = textWidth(s, size);
  const left = Math.round(o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x);
  const shadow = o.shadow === undefined ? '#000' : o.shadow;
  ctx.drawImage(textImage(s, size, o.color ?? '#fff', shadow), left, Math.round(y));
}

export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Thick pixel line built from squares, so edges stay crisp when scaled. */
export function seg(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, w: number, color: string) {
  ctx.fillStyle = color;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
  for (let i = 0; i <= steps; i++) {
    const cx = x1 + ((x2 - x1) * i) / steps;
    const cy = y1 + ((y2 - y1) * i) / steps;
    ctx.fillRect(Math.round(cx - w / 2), Math.round(cy - w / 2), w, w);
  }
}

export function circle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.fillStyle = color;
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    ctx.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1);
  }
}

/** Deterministic random (mulberry32) so procedural scenery looks the same every load. */
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
