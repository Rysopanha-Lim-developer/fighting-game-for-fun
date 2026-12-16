// Headless self-check: runs real game logic in Node (no canvas, no keyboard). Run: npm test
import assert from 'node:assert/strict';

// input.ts listens for keys and the mouse at import time: keep the handlers so test 8 can fake events
const handlers: Record<string, (e: any) => void> = {};
(globalThis as any).addEventListener = (type: string, fn: (e: any) => void) => { handlers[type] = fn; };

const { Fighter } = await import('../src/fighter');
const { ROSTER } = await import('../src/roster');
const { resolveHit } = await import('../src/combat');
const { MatchScene } = await import('../src/match');
const { game } = await import('../src/game');
const { createProfile } = await import('../src/profile');
const { chinatown } = await import('../src/stage');
const { overlap } = await import('../src/fighter');

const idle = { left: false, right: false, up: false, down: false, attack: null };

// 1. hit rules: only landed hits give meter; blocks give chip damage only
assert.equal(resolveHit({ heavy: true } as any, 100, true, false).meterGain, 0);
assert.ok(resolveHit({ heavy: true } as any, 100, true, false).damage > 0);
assert.equal(resolveHit({ heavy: false } as any, 40, false, true).meterGain, 0);
assert.ok(resolveHit({ heavy: true } as any, 100, false, false).meterGain > resolveHit({ heavy: false } as any, 40, false, false).meterGain);

// 2. every fighter's normals and ultimate can actually reach an opponent standing close
for (const def of ROSTER) {
  for (const action of ['lp', 'hp', 'lk', 'hk', 'ult'] as const) {
    const a = new Fighter(def, 100, 1);
    const b = new Fighter(ROSTER[0], 122, -1);
    a.meter = 100;
    let connected = false;
    a.update({ ...idle, attack: action }, b);
    for (let f = 0; f < 90 && !connected; f++) {
      const hb = a.activeHitbox();
      const hurt = b.hurtbox();
      if (hb && hurt && overlap(hb, hurt)) connected = true;
      a.update(idle, b);
    }
    assert.ok(connected, `${def.name} ${action} never connects at close range`);
  }
}
// 2b. the beam and the teleport reach a far-away opponent; the grab can't be blocked
for (const id of ['hushen', 'sable']) {
  const a = new Fighter(ROSTER.find((d) => d.id === id)!, 60, 1);
  const b = new Fighter(ROSTER[0], 250, -1);
  a.meter = 100;
  a.update({ ...idle, attack: 'ult' }, b);
  let connected = false;
  for (let f = 0; f < 90 && !connected; f++) {
    const hb = a.activeHitbox(), hurt = b.hurtbox();
    if (hb && hurt && overlap(hb, hurt)) connected = true;
    a.update(idle, b);
  }
  assert.ok(connected, `${id} ultimate should reach across the stage`);
}
assert.ok(ROSTER.find((d) => d.id === 'rook')!.ult.unblockable);

// 3. a full best-of-3 match vs a player who does nothing: CPU must win 2-0 and the record is saved
for (const cpu of ROSTER) {
  game.difficulty = 'hard';
  game.profile = createProfile('TEST');
  let exited = false;
  const m = new MatchScene({ p1: ROSTER[0], p2: cpu, stage: chinatown, onExit: () => { exited = true; } });
  for (let f = 0; f < 60 * 60 * 6 && m.wins[1] < 2; f++) m.update();
  assert.deepEqual(m.wins, [0, 2], `CPU ${cpu.name} failed to win: ${m.wins}`);
  assert.equal(game.profile.losses, 1);
  assert.equal(game.profile.history[0].opponent, cpu.id);
  assert.equal(exited, false);
}

// 4. easy CPU still plays (beats a player who does nothing), it just hits softer and slower
{
  game.difficulty = 'easy';
  game.profile = createProfile('TEST');
  const m = new MatchScene({ p1: ROSTER[0], p2: ROSTER[2], stage: chinatown, onExit: () => {} });
  for (let f = 0; f < 60 * 60 * 6 && m.wins[1] < 2; f++) m.update();
  assert.deepEqual(m.wins, [0, 2], `easy CPU failed to win vs idle player: ${m.wins}`);
}

// 5. training: never ends, dummy never dies, ultimate always ready, no record saved
{
  game.profile = createProfile('TEST');
  const m = new MatchScene({ p1: ROSTER[1], p2: ROSTER[0], stage: chinatown, training: true, onExit: () => {} });
  for (let f = 0; f < 60 * 120; f++) {
    m.update();
    if (f > 200 && f % 90 === 0) m.p2.takeHit(m.p1, m.p1.def.ult, 300, false); // simulate heavy punishment
  }
  assert.deepEqual(m.wins, [0, 0]);
  assert.ok(m.p2.hp > 0 && m.p2.state !== 'ko', 'training dummy died');
  assert.equal(m.p1.meter, 100);
  assert.equal(game.profile.history.length, 0);
}

// 6. local versus: P2 is a human (no AI moves it), damage is unscaled, and nothing is recorded
{
  game.difficulty = 'easy';
  game.profile = createProfile('TEST');
  const m = new MatchScene({ p1: ROSTER[0], p2: ROSTER[0], stage: chinatown, versus: true, onExit: () => {} });
  const startX = m.p2.x;
  for (let f = 0; f < 60 * 30; f++) m.update();
  assert.equal(m.p2.x, startX, 'versus P2 moved without input: the AI is still driving it');
  assert.equal(m.p2.palette, ROSTER[0].altPalette, 'mirror match should recolor P2');
  // force a full match result: both rounds go to P2
  m.p1.hp = 1;
  m.p1.takeHit(m.p2, m.p2.def.ult, 1, false);
  for (let r = 0; r < 2 && m.wins[1] < 2; r++) {
    m.p1.hp = 0; m.p1.state = 'ko';
    for (let f = 0; f < 400 && m.wins[1] < 2; f++) { m.p1.hp = 0; m.update(); }
  }
  assert.deepEqual(m.wins, [0, 2]);
  assert.equal(game.profile.history.length, 0, 'versus must not touch the CPU record');
}

// 7. LAN lockstep: two simulated devices with laggy, jittery (but ordered) links play a full match
//    with random inputs; both must end in exactly the same state with no desync.
{
  const { Net, NetMatchScene, pack, unpack } = await import('../src/net');
  const { rng } = await import('../src/gfx');
  for (let n = 0; n < 64; n++) assert.equal(pack(unpack(n & 0b1101111)), n & 0b1101111); // attack ids 0..5 round-trip
  game.profile = createProfile('TEST');
  const host = new Net(true), guest = new Net(false);
  let tick = 0;
  const link = (to: InstanceType<typeof Net>, seed: number) => {
    const r = rng(seed);
    const q: { at: number; msg: unknown }[] = [];
    let last = 0;
    return {
      send: (m: unknown) => { last = Math.max(last, tick + 1 + Math.floor(r() * 6)); q.push({ at: last, msg: JSON.parse(JSON.stringify(m)) }); },
      flush: () => { while (q.length && q[0].at <= tick) to.receive(q.shift()!.msg); },
    };
  };
  const toGuest = link(guest, 1), toHost = link(host, 2);
  host.send = toGuest.send; guest.send = toHost.send;
  host.status = guest.status = 'open';
  // malformed / hostile messages are ignored
  host.receive({ t: 'in', m: 'x', f: 1, i: 1 }); host.receive(null); host.receive({ t: 'start', m: 9, p1: 'nobody', p2: 'kane', names: [] });
  assert.equal(host.matchId, 0);

  const start = { t: 'start', m: 1, p1: 'kane', p2: 'meilin', stage: 'hell', names: ['HOSTY', 'GUESTY'] } as const;
  host.receive({ ...start, stage: 'moon' }); // unknown stage: rejected
  assert.equal(host.matchId, 0);
  host.beginMatch(1); guest.beginMatch(1);
  const randomPlayer = (seed: number) => {
    const r = rng(seed);
    const acts = ['lp', 'hp', 'lk', 'hk', 'ult'] as const;
    return () => ({ left: r() < 0.3, right: r() < 0.4, up: r() < 0.03, down: r() < 0.1, attack: r() < 0.15 ? acts[Math.floor(r() * 5)] : null });
  };
  const a = new NetMatchScene(host, { ...start, names: ['HOSTY', 'GUESTY'] }, () => {}, randomPlayer(11));
  const b = new NetMatchScene(guest, { ...start, names: ['HOSTY', 'GUESTY'] }, () => {}, randomPlayer(22));
  for (tick = 0; tick < 60 * 900 && !(a.match.over && b.match.over); tick++) {
    toGuest.flush(); toHost.flush();
    a.update(); b.update();
  }
  assert.ok(a.match.over && b.match.over, 'LAN match never finished');
  a.update(); b.update(); // results screen frame: this is where each device saves its result
  assert.equal(a.match.checksum(), b.match.checksum(), 'devices ended in different states');
  assert.deepEqual(a.match.wins, b.match.wins);
  assert.ok(!a.desync && !b.desync, 'desync detected');
  assert.equal(game.profile.lan.w + game.profile.lan.l, 2, 'each device records its own LAN result');
}

// 8. mouse play: the fighter walks toward the cursor, clicks/scroll attack, the ultimate needs a full meter
{
  const { input, mouseIntent } = await import('../src/input');
  input.attachCanvas({ getBoundingClientRect: () => ({ left: 0, top: 0, width: 384, height: 224 }) } as any);
  let ts = 0;
  const ev = (type: string, e: object = {}) => handlers[type]({ preventDefault() {}, timeStamp: (ts += 500), ...e });
  const at = (x: number, y: number) => { ev('mousemove', { clientX: x - 20, clientY: y }); ev('mousemove', { clientX: x, clientY: y }); };
  const step = () => input.endStep();
  const me = new Fighter(ROSTER[0], 150, 1);

  at(250, 170);
  let it = mouseIntent(me);
  assert.ok(it.right && !it.left && !it.up && !it.down, 'cursor ahead: walk forward');
  at(60, 170); it = mouseIntent(me);
  assert.ok(it.left && !it.right, 'cursor behind: walk back (block)');
  at(152, 170); it = mouseIntent(me);
  assert.ok(!it.left && !it.right, 'cursor on the fighter: stand still');
  at(152, 60); assert.ok(mouseIntent(me).up, 'cursor high: jump');
  at(152, 210); assert.ok(mouseIntent(me).down, 'cursor low: crouch');
  handlers.keydown({ code: 'KeyD', key: 'd', repeat: false, preventDefault() {} });
  assert.ok(!mouseIntent(me).down, 'a move key takes steering back from the mouse');
  handlers.keyup({ code: 'KeyD' }); step();

  const click = (button: number) => { ev('mousedown', { button, clientX: 152, clientY: 170 }); ev('mouseup', { button }); };
  click(0); assert.equal(mouseIntent(me).attack, 'lp'); step();
  assert.equal(mouseIntent(me).attack, null, 'a click attacks once');
  click(2); assert.equal(mouseIntent(me).attack, 'hp'); step();
  ev('wheel', { deltaY: 3, deltaMode: 0 }); assert.equal(mouseIntent(me).attack, 'lk'); step();
  ev('wheel', { deltaY: 3, deltaMode: 0 }); step(); // same swipe: no second kick
  assert.equal(mouseIntent(me).attack, null, 'one touchpad swipe = one kick');
  ev('wheel', { deltaY: -100, deltaMode: 0 }); assert.equal(mouseIntent(me).attack, 'hk'); step();
  click(1); assert.equal(mouseIntent(me).attack, null, 'no ultimate without meter'); step();
  me.meter = 100;
  click(1); assert.equal(mouseIntent(me).attack, 'ult', 'middle click = ultimate'); step();
  for (let i = 0; i < 60; i++) step();
  click(2); mouseIntent(me); step(); click(2);
  assert.equal(mouseIntent(me).attack, 'ult', 'double right-click = ultimate');
  step(); assert.equal(mouseIntent(me).attack, 'ult', 'the ultimate stays queued until the punch ends');
}

console.log(`selfcheck OK: hit rules, ${ROSTER.length * 5} moves, ${ROSTER.length + 1} CPU matches + records, training, local versus, LAN lockstep, mouse`);
