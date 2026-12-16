// LAN versus netcode: delay-based lockstep. Transport-agnostic (peer.ts plugs PeerJS in), so tests can fake the link.
import { sfx } from './audio';
import { W } from './const';
import type { Action, Intent } from './fighter';
import { game, type Scene } from './game';
import { rect, text } from './gfx';
import { input, KEYS, mouse } from './input';
import { MatchScene, readIntent } from './match';
import { recordLan } from './profile';
import { ROSTER } from './roster';
import { STAGES } from './stage';

/** Inputs are applied this many frames after they're pressed, so they reach the other device in time. */
export const INPUT_DELAY = 3;
export const PROTOCOL = 3; // bump when messages change; mismatched versions refuse to play
const TIMEOUT_MS = 6000;

export type StartMsg = { t: 'start'; m: number; p1: string; p2: string; stage: string; names: [string, string] };
export type Msg =
  | { t: 'hello'; name: string; v: number }
  | { t: 'pick'; id: string | null }
  | StartMsg
  | { t: 'in'; m: number; f: number; i: number }
  | { t: 'sum'; m: number; f: number; h: string }
  | { t: 'rematch' }
  | { t: 'ping' };

export const cleanName = (s: unknown) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9 _-]/g, '').slice(0, 12) || 'RIVAL';

/** Everything from the other device is untrusted: check the shape before using it. */
function parseMsg(d: unknown): Msg | null {
  if (!d || typeof d !== 'object') return null;
  const o = d as Record<string, unknown>;
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const fighter = (v: unknown): v is string => typeof v === 'string' && ROSTER.some((r) => r.id === v);
  switch (o.t) {
    case 'ping': return { t: 'ping' };
    case 'rematch': return { t: 'rematch' };
    case 'hello': return num(o.v) ? { t: 'hello', name: cleanName(o.name), v: o.v } : null;
    case 'pick': return o.id === null || fighter(o.id) ? { t: 'pick', id: o.id } : null;
    case 'start':
      return num(o.m) && fighter(o.p1) && fighter(o.p2) && Array.isArray(o.names) && STAGES.some((s) => s.id === o.stage)
        ? { t: 'start', m: o.m, p1: o.p1, p2: o.p2, stage: o.stage as string, names: [cleanName(o.names[0]), cleanName(o.names[1])] }
        : null;
    case 'in': return num(o.m) && num(o.f) && num(o.i) ? { t: 'in', m: o.m, f: o.f, i: o.i } : null;
    case 'sum': return num(o.m) && num(o.f) && typeof o.h === 'string' ? { t: 'sum', m: o.m, f: o.f, h: o.h } : null;
  }
  return null;
}

/** One connection to the other device. peer.ts sets `send`/`close` and feeds `receive`. */
export class Net {
  status: 'connecting' | 'waiting' | 'open' | 'closed' | 'error' = 'connecting';
  error = '';
  code = '';
  remoteName = 'RIVAL';
  matchId = 0;
  remote = new Map<number, number>(); // frame -> packed input from the other device
  remoteSums = new Map<number, string>();
  inbox: Msg[] = []; // lobby/rematch messages, drained by the current scene
  lastHeard = Date.now();
  send: (m: Msg) => void = () => {};
  close: () => void = () => {};

  constructor(public isHost: boolean) {}

  receive(raw: unknown) {
    const m = parseMsg(raw);
    if (!m) return;
    this.lastHeard = Date.now();
    switch (m.t) {
      case 'ping': return;
      case 'in': if (m.m === this.matchId) this.remote.set(m.f, m.i); return;
      case 'sum': if (m.m === this.matchId) this.remoteSums.set(m.f, m.h); return;
      case 'start': this.beginMatch(m.m); break; // must happen before the next 'in' messages arrive
      case 'hello':
        this.remoteName = m.name;
        if (m.v !== PROTOCOL) { this.status = 'error'; this.error = 'GAME VERSIONS DIFFER. BOTH PLAYERS: UPDATE THE GAME'; }
        break;
    }
    this.inbox.push(m);
  }

  beginMatch(m: number) {
    this.matchId = m;
    this.remote.clear();
    this.remoteSums.clear();
  }

  get lost() {
    return this.status === 'closed' || (this.status === 'open' && Date.now() - this.lastHeard > TIMEOUT_MS);
  }
}

const ACTIONS: (Action | null)[] = [null, 'lp', 'hp', 'lk', 'hk', 'ult'];
export const pack = (it: Intent) =>
  (+it.left) | (+it.right << 1) | (+it.up << 2) | (+it.down << 3) | (ACTIONS.indexOf(it.attack) << 4);
export const unpack = (n: number): Intent => ({
  left: !!(n & 1), right: !!(n & 2), up: !!(n & 4), down: !!(n & 8), attack: ACTIONS[(n >> 4) & 7] ?? null,
});

/**
 * A versus match kept in lockstep: frame N only runs once both devices' inputs for frame N are known.
 * Host is P1 (left), guest is P2 (right). Each player uses the normal single-player keys on their own device.
 */
export class NetMatchScene implements Scene {
  match: MatchScene;
  desync = false;
  private frame = 0;
  private local = new Map<number, number>();
  private mySums = new Map<number, string>();
  private stall = 0;
  private escT = 0;
  private ready = false;
  private remoteReady = false;
  private recorded = false;

  constructor(
    private net: Net,
    private start: StartMsg,
    private onLeave: () => void,
    private readLocal: () => Intent = () => readIntent(KEYS.solo, net.isHost ? this.match.p1 : this.match.p2),
  ) {
    const def = (id: string) => ROSTER.find((d) => d.id === id)!;
    const stage = STAGES.find((s) => s.id === start.stage)!;
    this.match = new MatchScene({ p1: def(start.p1), p2: def(start.p2), stage, versus: true, online: true, names: start.names, onExit: onLeave });
    for (let f = 0; f < INPUT_DELAY; f++) { this.local.set(f, 0); net.remote.set(f, 0); }
  }

  private leave() {
    this.net.close();
    this.onLeave();
  }

  update() {
    for (const m of this.net.inbox.splice(0)) {
      if (m.t === 'rematch') this.remoteReady = true;
      if (m.t === 'start' && !this.net.isHost) return game.go(new NetMatchScene(this.net, m, this.onLeave));
    }
    if (this.net.lost) {
      if (input.pressed('Enter', 'Escape')) this.leave();
      return;
    }
    if (this.match.over) return this.updateOver();

    if (input.pressed('Escape')) {
      if (this.escT > 0) return this.leave();
      this.escT = 90;
    }
    if (this.escT > 0) this.escT--;

    // read this device's input now, apply it INPUT_DELAY frames later on both devices
    const target = this.frame + INPUT_DELAY;
    if (!this.local.has(target)) {
      const i = pack(this.readLocal());
      this.local.set(target, i);
      this.net.send({ t: 'in', m: this.net.matchId, f: target, i });
    }
    const theirs = this.net.remote.get(this.frame);
    if (theirs === undefined) { this.stall++; return; } // their input hasn't arrived: wait, never guess
    this.stall = 0;

    const mine = unpack(this.local.get(this.frame)!);
    const other = unpack(theirs);
    this.match.netIntents = this.net.isHost ? [mine, other] : [other, mine];
    this.match.update();

    // every second both sides compare a fingerprint of the game state
    if (this.frame % 60 === 0) {
      const h = this.match.checksum();
      this.mySums.set(this.frame, h);
      this.net.send({ t: 'sum', m: this.net.matchId, f: this.frame, h });
    }
    for (const [f, h] of this.net.remoteSums) {
      const own = this.mySums.get(f);
      if (own === undefined) continue;
      if (own !== h) this.desync = true;
      this.net.remoteSums.delete(f);
      this.mySums.delete(f);
    }
    this.local.delete(this.frame - 1);
    this.net.remote.delete(this.frame - 1);
    this.frame++;
  }

  private updateOver() {
    this.match.update(); // results animation only; no gameplay runs after the match ends
    if (!this.recorded) {
      this.recorded = true;
      if (game.profile) recordLan(game.profile, (this.match.wins[0] >= 2) === this.net.isHost);
    }
    if (!this.ready && (input.pressed('Enter', 'Space') || mouse.pressed(0))) { this.ready = true; this.net.send({ t: 'rematch' }); sfx.select(); }
    if (input.pressed('Escape')) return this.leave();
    if (this.net.isHost && this.ready && this.remoteReady) {
      const s: StartMsg = { ...this.start, m: this.net.matchId + 1 };
      this.net.beginMatch(s.m);
      this.net.send(s);
      game.go(new NetMatchScene(this.net, s, this.onLeave));
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    this.match.draw(ctx);
    const note = (s: string, y: number, color = '#f3e6b0') => {
      rect(ctx, 0, y - 3, W, 11, 'rgba(0,0,0,0.6)');
      text(ctx, s, W / 2, y, { color, align: 'center' });
    };
    if (this.net.lost) {
      ctx.globalAlpha = 0.75;
      rect(ctx, 0, 0, W, 224, '#000');
      ctx.globalAlpha = 1;
      text(ctx, 'CONNECTION LOST', W / 2, 90, { size: 3, color: '#ff6050', align: 'center' });
      text(ctx, 'YOUR OPPONENT LEFT OR THE WI-FI DROPPED', W / 2, 118, { align: 'center' });
      text(ctx, 'PRESS ENTER FOR THE MENU', W / 2, 134, { color: '#ffd040', align: 'center' });
      return;
    }
    if (this.stall > 20) note('WAITING FOR OPPONENT...', 150);
    if (this.escT > 0) note('PRESS ESC AGAIN TO LEAVE THE MATCH', 176, '#ff8070');
    if (this.desync) note('GAMES OUT OF SYNC - PLEASE REMATCH', 186, '#ff6050');
    if (this.match.over) {
      if (this.ready && !this.remoteReady) note(`WAITING FOR ${this.net.remoteName}...`, 180);
      if (!this.ready && this.remoteReady) note(`${this.net.remoteName} WANTS A REMATCH!`, 180, '#40d080');
    }
  }
}
