// Versus submenu + LAN lobby: host (shows a room code), join (type the code), pick fighters.
import { sfx } from './audio';
import { W } from './const';
import { Fighter } from './fighter';
import { game, type Scene } from './game';
import { rect, text } from './gfx';
import { hint, input, menuBack, menuDown, menuNext, menuOk, menuPrev, menuUp, mouse, mouseMenu, type Rect } from './input';
import { toMenu } from './menu';
import { NetMatchScene, type Net, type StartMsg } from './net';
import { hostGame, joinGame } from './peer';
import { ROSTER } from './roster';
import { STAGES } from './stage';
import { backdrop, CharSelectScene, drawBig, drawRosterRow, rosterRects } from './select';

const leaveTo = (net: Net) => () => { net.close(); toMenu(); };

export class VersusMenuScene implements Scene {
  private sel = 0;
  private items = ['SAME KEYBOARD', 'HOST LAN GAME', 'JOIN LAN GAME'];

  update() {
    const n = this.items.length;
    const m = mouseMenu(this.items.map((_, i): Rect => [W / 2 - 90, 67 + i * 22, 180, 16]), this.sel);
    this.sel = m.sel;
    if (menuUp()) { this.sel = (this.sel + n - 1) % n; sfx.move(); }
    if (menuDown()) { this.sel = (this.sel + 1) % n; sfx.move(); }
    if (menuBack()) { sfx.back(); toMenu(); }
    if (menuOk() || m.ok) {
      sfx.select();
      if (this.sel === 0) game.go(new CharSelectScene(toMenu, 'versus'));
      if (this.sel === 1) game.go(new HostScene());
      if (this.sel === 2) game.go(new JoinScene());
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    backdrop(ctx);
    text(ctx, 'VERSUS', W / 2, 20, { size: 4, color: '#ffd040', align: 'center' });
    this.items.forEach((s, i) => {
      const sel = i === this.sel;
      if (sel) rect(ctx, W / 2 - 90, 67 + i * 22, 180, 16, 'rgba(200,30,40,0.45)');
      text(ctx, s, W / 2, 70 + i * 22, { size: 2, color: sel ? '#ffd040' : '#a89098', align: 'center' });
    });
    const tips = this.sel === 0
      ? ['TWO PLAYERS ON THIS KEYBOARD.', 'SEE CONTROLS FOR THE P1 / P2 KEYS.']
      : ['TWO DEVICES ON THE SAME WI-FI, BOTH OPEN THE GAME.', 'EACH PLAYER USES THE NORMAL KEYS (WASD + U I J K L).', 'THE FIRST HANDSHAKE NEEDS INTERNET (FREE PEERJS SERVER).'];
    tips.forEach((t, i) => text(ctx, t, W / 2, 150 + i * 11, { color: '#80c8f0', align: 'center' }));
    text(ctx, hint('W/S: MOVE   ENTER: SELECT   ESC: BACK', 'CLICK: SELECT   RIGHT-CLICK: BACK'), W / 2, 208, { color: '#806878', align: 'center' });
  }
}

function statusLine(ctx: CanvasRenderingContext2D, net: Net | null, y: number) {
  if (!net) return;
  if (net.status === 'error') text(ctx, net.error, W / 2, y, { color: '#ff6050', align: 'center' });
  else if (net.status === 'connecting') text(ctx, 'CONNECTING' + '.'.repeat((game.frame >> 4) % 4), W / 2, y, { color: '#f3e6b0', align: 'center' });
}

class HostScene implements Scene {
  private net = hostGame();

  update() {
    if (this.net.status === 'open') return game.go(new OnlineSelectScene(this.net));
    if (menuBack()) { sfx.back(); this.net.close(); game.go(new VersusMenuScene()); }
  }

  draw(ctx: CanvasRenderingContext2D) {
    backdrop(ctx);
    text(ctx, 'HOST LAN GAME', W / 2, 20, { size: 3, color: '#ffd040', align: 'center' });
    if (this.net.status === 'waiting') {
      text(ctx, 'ROOM CODE', W / 2, 60, { color: '#a89098', align: 'center' });
      rect(ctx, W / 2 - 70, 72, 140, 44, '#2a1018');
      text(ctx, this.net.code, W / 2, 80, { size: 7, color: '#ffd040', align: 'center' });
      text(ctx, 'WAITING FOR YOUR FRIEND' + '.'.repeat((game.frame >> 4) % 4), W / 2, 130, { align: 'center' });
      text(ctx, 'ON THE OTHER DEVICE: VERSUS > JOIN LAN GAME', W / 2, 146, { color: '#80c8f0', align: 'center' });
      text(ctx, 'AND TYPE THIS CODE', W / 2, 156, { color: '#80c8f0', align: 'center' });
    }
    statusLine(ctx, this.net, 100);
    text(ctx, hint('ESC: CANCEL', 'RIGHT-CLICK: CANCEL'), W / 2, 208, { color: '#806878', align: 'center' });
  }
}

class JoinScene implements Scene {
  private code = '';
  private net: Net | null = null;

  update() {
    const net = this.net;
    if (net?.status === 'open') return game.go(new OnlineSelectScene(net));
    if (input.pressed('Escape') || mouse.pressed(2)) { // not menuBack(): Backspace edits the code here
      sfx.back();
      net?.close();
      return game.go(new VersusMenuScene());
    }
    if (net && net.status !== 'error') return; // connecting: ignore typing
    for (const ch of input.typed()) {
      const c = ch.toUpperCase();
      if (/^[A-Z0-9]$/.test(c) && this.code.length < 4) { this.code += c; this.net = null; sfx.move(); }
    }
    if (input.pressed('Backspace') && this.code) { this.code = this.code.slice(0, -1); this.net = null; }
    if ((input.pressed('Enter') || mouse.click(W / 2 - 70, 72, 140, 44)) && this.code.length === 4) { sfx.select(); this.net = joinGame(this.code); }
  }

  draw(ctx: CanvasRenderingContext2D) {
    backdrop(ctx);
    text(ctx, 'JOIN LAN GAME', W / 2, 20, { size: 3, color: '#ffd040', align: 'center' });
    text(ctx, 'TYPE THE ROOM CODE SHOWN ON THE HOST', W / 2, 60, { color: '#a89098', align: 'center' });
    rect(ctx, W / 2 - 70, 72, 140, 44, '#2a1018');
    const cursor = this.code.length < 4 && game.frame % 40 < 20 ? '_' : '';
    text(ctx, this.code + cursor, W / 2, 80, { size: 7, color: '#ffd040', align: 'center' });
    statusLine(ctx, this.net, 130);
    text(ctx, 'ENTER: JOIN   BACKSPACE: DELETE   ESC: BACK', W / 2, 208, { color: '#806878', align: 'center' });
  }
}

/** Both players pick at the same time, each on their own device. Host = P1 (left side). */
class OnlineSelectScene implements Scene {
  private sel = 0;
  private locked = false;
  private remotePick: string | null = null;
  private stage = 0; // host chooses (W/S)
  private fighters = ROSTER.map((d) => new Fighter(d, 0, 1));

  constructor(private net: Net) {}

  update() {
    const net = this.net;
    this.fighters.forEach((f) => f.t++);
    for (const m of net.inbox.splice(0)) {
      if (m.t === 'pick') this.remotePick = m.id;
      if (m.t === 'start' && !net.isHost) return game.go(new NetMatchScene(net, m, leaveTo(net)));
    }
    if (net.lost || net.status === 'error') {
      if (input.pressed('Enter', 'Escape') || mouse.pressed(0) || mouse.pressed(2)) leaveTo(net)();
      return;
    }
    const stageClick = net.isHost && mouse.click(W / 2 - 110, 176, 220, 12);
    if (net.isHost && (menuUp() || menuDown() || stageClick)) {
      this.stage = (this.stage + (menuDown() ? 1 : STAGES.length - 1)) % STAGES.length;
      sfx.move();
    }
    if (!this.locked) {
      const m = mouseMenu(rosterRects(34), this.sel);
      this.sel = m.sel;
      if (menuPrev()) { this.sel = (this.sel + ROSTER.length - 1) % ROSTER.length; sfx.move(); }
      if (menuNext()) { this.sel = (this.sel + 1) % ROSTER.length; sfx.move(); }
      if (menuOk() || m.ok) { this.locked = true; net.send({ t: 'pick', id: ROSTER[this.sel].id }); sfx.select(); }
      else if (menuBack()) { sfx.back(); leaveTo(net)(); }
    } else if (menuBack()) {
      this.locked = false;
      net.send({ t: 'pick', id: null });
      sfx.back();
    }
    // the host starts the match once both have locked in
    if (net.isHost && this.locked && this.remotePick) {
      const s: StartMsg = {
        t: 'start', m: net.matchId + 1, p1: ROSTER[this.sel].id, p2: this.remotePick, stage: STAGES[this.stage].id,
        names: [game.profile?.username ?? 'HOST', net.remoteName],
      };
      net.beginMatch(s.m);
      net.send(s);
      game.go(new NetMatchScene(net, s, leaveTo(net)));
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    backdrop(ctx);
    const net = this.net;
    text(ctx, 'PICK YOUR FIGHTER', W / 2, 8, { size: 2, color: '#ffd040', align: 'center' });
    text(ctx, `VS ${net.remoteName}   (YOU ARE ${net.isHost ? 'P1, LEFT' : 'P2, RIGHT'})`, W / 2, 24, { color: '#80c8f0', align: 'center' });
    drawRosterRow(ctx, this.fighters, this.sel, 34, this.locked ? '#40d080' : '#ffd040',
      (d) => (this.remotePick === d.id ? ['FOE', '#2050c0'] : null));
    const d = ROSTER[this.sel];
    drawBig(ctx, this.fighters[this.sel], 40, 154, 1);
    text(ctx, `${d.name}: ${d.ult.name}`, 60, 112, { size: 2, color: '#ffd040' });
    text(ctx, `"${d.title}"  ${d.style}`, 60, 130, { color: '#c8a0b0' });
    const you = this.locked ? 'YOU: LOCKED IN' : 'YOU: CHOOSING';
    const them = this.remotePick ? `${net.remoteName}: READY` : `${net.remoteName}: CHOOSING`;
    text(ctx, you, 20, 160, { size: 2, color: this.locked ? '#40d080' : '#f3e6b0' });
    text(ctx, them, W - 20, 160, { size: 2, color: this.remotePick ? '#40d080' : '#f3e6b0', align: 'right' });
    const stageLine = net.isHost ? `STAGE: < ${STAGES[this.stage].name} >   (${hint('W/S', 'CLICK')})` : 'STAGE: THE HOST CHOOSES';
    text(ctx, stageLine, W / 2, 180, { color: '#80c8f0', align: 'center' });
    if (this.locked && this.remotePick && !net.isHost) text(ctx, 'STARTING...', W / 2, 192, { align: 'center' });
    if (net.lost || net.status === 'error') {
      rect(ctx, 0, 176, W, 24, '#000');
      text(ctx, net.status === 'error' ? net.error : 'CONNECTION LOST. PRESS ENTER', W / 2, 184, { color: '#ff6050', align: 'center' });
    }
    const keys = this.locked ? 'ESC: CHANGE FIGHTER' : 'A/D: CHOOSE   ENTER: LOCK IN   ESC: LEAVE';
    const clicks = this.locked ? 'RIGHT-CLICK: CHANGE FIGHTER' : 'CLICK: LOCK IN   RIGHT-CLICK: LEAVE';
    text(ctx, hint(keys, clicks), W / 2, 208, { color: '#806878', align: 'center' });
  }
}
