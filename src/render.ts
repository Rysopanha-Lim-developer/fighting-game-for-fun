import type { Fighter, Palette } from './fighter';
import { rect, seg } from './gfx';

type P = [number, number];
/** Joint positions relative to the feet, facing right. Limbs: [shoulder|hip, elbow|knee, hand|foot]. */
interface Pose { hip: P; neck: P; head: P; fa: P[]; ba: P[]; fl: P[]; bl: P[] }

const stand = (b = 0): Pose => ({
  hip: [0, -20], neck: [1, -36 + b], head: [2, -42 + b],
  fa: [[3, -34 + b], [9, -29 + b], [11, -35 + b]],
  ba: [[-1, -34 + b], [2, -27 + b], [6, -31 + b]],
  fl: [[2, -20], [6, -11], [7, 0]],
  bl: [[-2, -20], [-5, -10], [-7, 0]],
});

const with_ = (base: Pose, o: Partial<Pose>): Pose => ({ ...base, ...o });

const POSES = {
  crouch: (): Pose => ({
    hip: [0, -12], neck: [2, -26], head: [3, -32],
    fa: [[4, -24], [10, -19], [12, -25]], ba: [[0, -24], [4, -17], [7, -21]],
    fl: [[2, -12], [9, -9], [8, 0]], bl: [[-2, -12], [-8, -6], [-9, 0]],
  }),
  jump: (): Pose => ({
    hip: [0, -22], neck: [1, -38], head: [2, -44],
    fa: [[3, -36], [9, -31], [11, -37]], ba: [[-1, -36], [2, -29], [6, -33]],
    fl: [[2, -22], [8, -18], [5, -10]], bl: [[-2, -22], [-3, -14], [-7, -12]],
  }),
  lp: () => with_(stand(), { neck: [2, -36], fa: [[3, -35], [10, -35], [17, -35]] }),
  hp: () => with_(stand(), {
    neck: [4, -36], head: [5, -42], fa: [[5, -35], [13, -34], [21, -34]],
    ba: [[0, -35], [-4, -29], [-2, -33]], bl: [[-2, -20], [-6, -10], [-10, 0]],
  }),
  lk: () => with_(stand(), { neck: [-1, -36], head: [-1, -42], fl: [[2, -20], [9, -18], [17, -17]] }),
  hk: () => with_(stand(), {
    neck: [-3, -35], head: [-4, -41], fl: [[2, -21], [9, -28], [19, -36]], bl: [[-2, -20], [-3, -10], [-3, 0]],
  }),
  hurt: () => with_(stand(), { neck: [-3, -35], head: [-5, -41], fa: [[-1, -34], [3, -30], [6, -27]], ba: [[-3, -34], [-6, -29], [-8, -33]] }),
  block: () => with_(stand(), { fa: [[3, -35], [8, -37], [8, -44]], ba: [[0, -35], [6, -35], [7, -40]] }),
  ko: (): Pose => ({
    hip: [0, -3], neck: [-14, -4], head: [-20, -5],
    fa: [[-12, -4], [-8, -2], [-4, -2]], ba: [[-12, -4], [-16, -2], [-20, -1]],
    fl: [[0, -3], [8, -3], [16, -2]], bl: [[0, -3], [8, -4], [15, -4]],
  }),
  ultUp: () => with_(POSES.jump(), { fa: [[3, -37], [7, -47], [8, -57]], neck: [2, -38], head: [3, -44] }),
  raise: () => with_(stand(), { neck: [0, -37], fa: [[3, -36], [4, -46], [2, -54]], ba: [[-1, -36], [-2, -46], [0, -54]] }),
  slam: () => with_(POSES.crouch(), { neck: [4, -25], head: [6, -31], fa: [[4, -24], [10, -14], [14, -2]], ba: [[0, -24], [6, -14], [10, -2]] }),
  lunge: (): Pose => ({
    hip: [0, -18], neck: [7, -32], head: [10, -37],
    fa: [[7, -30], [15, -30], [23, -30]], ba: [[5, -30], [0, -26], [-4, -28]],
    fl: [[2, -18], [10, -10], [12, 0]], bl: [[-2, -18], [-9, -9], [-15, 0]],
  }),
  win: () => with_(stand(), { fa: [[3, -35], [5, -44], [6, -53]] }),
};

function lerpPose(a: Pose, b: Pose, k: number): Pose {
  const l = (p: P, q: P): P => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  const ls = (ps: P[], qs: P[]) => ps.map((p, i) => l(p, qs[i]));
  return { hip: l(a.hip, b.hip), neck: l(a.neck, b.neck), head: l(a.head, b.head), fa: ls(a.fa, b.fa), ba: ls(a.ba, b.ba), fl: ls(a.fl, b.fl), bl: ls(a.bl, b.bl) };
}

function poseFor(f: Fighter): Pose {
  const m = f.move;
  switch (f.state) {
    case 'crouch': return POSES.crouch();
    case 'jump': return POSES.jump();
    case 'hitstun': return POSES.hurt();
    case 'blockstun': return f.low ? POSES.crouch() : POSES.block();
    case 'ko': return f.grounded ? POSES.ko() : POSES.hurt();
    case 'win': return POSES.win();
    case 'ult': {
      const u = f.def.ult;
      const end = u.startup + u.active;
      switch (u.pose) {
        case 'uppercut': return lerpPose(POSES.crouch(), POSES.ultUp(), Math.min(1, f.t / u.startup));
        case 'barrage': return f.t < u.startup || f.t >= end ? stand() : Math.floor(f.t / 3) % 2 ? POSES.lk() : POSES.hk();
        case 'slam': return f.t < u.startup ? lerpPose(stand(), POSES.raise(), f.t / u.startup) : f.t < end + 12 ? POSES.slam() : stand();
        case 'dash': return f.t < u.startup ? POSES.crouch() : f.t < end ? POSES.lunge() : stand();
      }
      return stand();
    }
    case 'attack': {
      if (!m || !f.action || f.action === 'ult') return stand();
      const base = f.grounded ? stand() : POSES.jump();
      const end = m.startup + m.active;
      // wind up → fully extended while active → pull back during recovery
      const k = f.t < m.startup ? f.t / m.startup : f.t < end ? 1 : Math.max(0, 1 - (f.t - end) / m.recovery);
      return lerpPose(base, POSES[f.action](), k);
    }
    case 'walk': {
      const s = Math.sin(f.t * 0.25) * 4;
      return with_(stand(), { fl: [[2, -20], [6 + s, -11], [7 + s * 1.5, 0]], bl: [[-2, -20], [-5 - s, -10], [-7 - s * 1.5, 0]] });
    }
    default:
      return f.holdBack && f.state === 'idle' ? POSES.block() : stand(Math.round(Math.sin(f.t * 0.08)));
  }
}

const OUTLINE = '#120a10';

export function drawFighter(ctx: CanvasRenderingContext2D, f: Fighter) {
  const pose = poseFor(f);
  const pal: Palette = f.flash > 0 && f.flash % 2 === 0
    ? { skin: '#fff', hair: '#fff', top: '#fff', trim: '#fff', pants: '#fff', belt: '#fff', shoes: '#fff' }
    : f.palette;
  const X = (p: P) => f.x + p[0] * f.facing;
  const Y = (p: P) => f.y + p[1];

  // ground shadow
  ctx.globalAlpha = 0.35;
  rect(ctx, f.x - 10, 199, 20, 3, '#000');
  ctx.globalAlpha = 1;

  // each part: outline pass then fill pass, so overlapping limbs stay readable
  const limb = (pts: P[], upperW: number, lowerW: number, upper: string, lower: string, end: string, endSize: number) => {
    for (const [w, c] of [[2, OUTLINE], [0, null]] as const) {
      seg(ctx, X(pts[0]), Y(pts[0]), X(pts[1]), Y(pts[1]), upperW + w, c ?? upper);
      seg(ctx, X(pts[1]), Y(pts[1]), X(pts[2]), Y(pts[2]), lowerW + w, c ?? lower);
      rect(ctx, X(pts[2]) - (endSize + w) / 2, Y(pts[2]) - (endSize + w) / 2, endSize + w, endSize + w, c ?? end);
    }
  };
  const big = f.def.bulk >= 14 ? 1 : 0;
  const arm = (pts: P[]) => limb(pts, 4 + big, 4 + big, pal.skin, pal.skin, pal.trim, 4 + big);
  const leg = (pts: P[]) => limb(pts, 6 + big, 5 + big, pal.pants, pal.pants, pal.shoes, 5);
  const hx = X(pose.head), hy = Y(pose.head);
  const backX = f.facing === 1 ? hx - 4 : hx + 2; // the back-of-head column
  const blob = (x: number, y: number, w: number, h: number) => {
    rect(ctx, x - 1, y - 1, w + 2, h + 2, OUTLINE);
    rect(ctx, x, y, w, h, pal.hair);
  };

  if (f.def.hair === 'long') blob(backX - (f.facing === 1 ? 1 : 0), hy - 5, 4, 18); // hair behind the body
  arm(pose.ba);
  leg(pose.bl);
  // torso + belt
  const tw = f.def.bulk;
  seg(ctx, X(pose.hip), Y(pose.hip), X(pose.neck), Y(pose.neck) + 3, tw + 2, OUTLINE);
  seg(ctx, X(pose.hip), Y(pose.hip), X(pose.neck), Y(pose.neck) + 3, tw, pal.top);
  seg(ctx, X(pose.hip), Y(pose.hip) - 4, X(pose.neck), Y(pose.neck) + 3, 2, pal.trim);
  rect(ctx, X(pose.hip) - tw / 2 - 1, Y(pose.hip) - 2, tw + 2, 3, pal.belt);
  leg(pose.fl);

  // hair pieces that sit above the head
  if (f.def.hair === 'topknot') blob(hx - 2 - f.facing * 2, hy - 9, 4, 4);
  if (f.def.hair === 'buns') { blob(hx - 6, hy - 8, 4, 4); blob(hx + 3, hy - 8, 4, 4); }
  // head: face, hair cap, eye
  rect(ctx, hx - 5, hy - 6, 11, 11, OUTLINE);
  rect(ctx, hx - 4, hy - 5, 9, 9, pal.skin);
  rect(ctx, hx - 4, hy - 5, 9, f.def.hair === 'buzz' ? 2 : 3, pal.hair);
  if (f.def.hair !== 'buzz') rect(ctx, backX, hy - 5, 3, f.def.hair === 'long' ? 9 : 7, pal.hair);
  rect(ctx, hx + f.facing * 2, hy - 1, 1, 2, OUTLINE);
  arm(pose.fa);
}
