// Headless self-check: runs real game logic in Node (no canvas, no keyboard). Run: npm test
import assert from 'node:assert/strict';

(globalThis as any).addEventListener = () => {}; // input.ts listens for keys at import time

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

console.log('selfcheck OK: hit rules, 20 moves connect, 5 CPU matches + records, training, local versus');
