import test from 'node:test';
import assert from 'node:assert/strict';
import * as motion from './path.mjs';

const turn = { live: true, turning: true, dx: 10, dy: -1, radius: 200 };
const still = { ...turn, turning: false, dx: 0, dy: 0 };
const original = { strength: 1, wisps: 0, momentum: 0 };
const frame = 1 / 60;
const sample = (state, movement, options, dt = frame) => {
  assert.equal(typeof motion.orbitWater, 'function', 'Orbit motion should drive adjustable water');
  return motion.orbitWater(state, movement, dt, options);
};

test('the default turn applies the live current with decorative wisps and no extra impulse', () => {
  assert.deepEqual(motion.waterDefaults, { strength: 1, wisps: 0.45, momentum: 0 });
  const start = sample({}, turn);
  assert.equal(start.vx, 600);
  assert.equal(start.vy, -60);
  assert.ok(start.wisp > 0);
});

test('only locked turns push 50% harder, with the same wisps and travel', () => {
  for (const hz of [30, 60, 120]) {
    for (const direction of [-1, 1]) {
      for (const strength of [0, 0.5, 1, 2]) {
        const step = { ...turn, dx: (direction * 600) / hz, dy: 0 };
        const settings = { ...motion.waterDefaults, strength };
        const free = sample({}, step, settings, 1 / hz);
        const locked = sample({}, { ...step, locked: true }, settings, 1 / hz);
        assert.equal(free.vx, strength ? direction * 600 * strength : 0);
        assert.deepEqual(locked, { ...free, vx: free.vx * 1.5 });
      }
    }
  }
  const idle = { ...still, dx: 0.5 };
  assert.deepEqual(sample({}, { ...idle, locked: true }), sample({}, idle));
});

test('the strength control can still double the local push', () => {
  const flow = sample({}, turn, { ...motion.waterDefaults, strength: 2 });
  assert.equal(flow.vx, 1200);
});

test('100% with the extras off reproduces the original push', () => {
  const state = {};
  const push = sample(state, turn, original);
  assert.equal(push.vx, 600);
  assert.equal(push.vy, -60);
  assert.equal(push.wisp, 0);
  assert.equal(sample(state, still, original).vx, 0);
});

test('idle card sway gets the original force with no added wisps or coast', () => {
  const state = {};
  const sway = sample(state, { ...still, dx: 0.5 });
  assert.equal(sway.vx, 30);
  assert.equal(sway.wisp, 0);
  assert.equal(sample(state, still).vx, 0);
});

test('wisps follow the drag, get stronger with speed and scale independently', () => {
  const strong = sample({}, turn, { ...original, wisps: 1 });
  const light = sample({}, turn, { ...original, wisps: 0.25 });
  const slow = sample({}, { ...turn, dx: 3 }, { ...original, wisps: 1 });
  const reverse = sample({}, { ...turn, dx: -10 }, { ...original, wisps: 1 });
  assert.ok(0 < slow.wisp && slow.wisp < strong.wisp);
  assert.equal(reverse.wisp, -strong.wisp);
  assert.equal(light.wisp, strong.wisp / 4);
  assert.equal(light.vx, strong.vx);
});

test('momentum decays over the selected time at different frame rates', () => {
  for (const hz of [30, 60, 120]) {
    const state = {};
    const flick = { ...turn, dx: 600 / hz };
    const coast = { ...motion.waterDefaults, momentum: 0.5 };
    const first = sample(state, flick, coast, 1 / hz);
    assert.equal(first.vx, 600);
    let tail = first;
    for (let i = 0; i < hz / 2; i++) {
      const next = sample(state, still, coast, 1 / hz);
      assert.ok(next.vx >= 0 && next.vx < tail.vx);
      if (i < hz / 2 - 1) assert.ok(next.vx > 0);
      tail = next;
    }
    assert.ok(tail.vx < 1e-6);
    assert.equal(sample(state, still).vx, 0);
  }
});

test('a longer coast survives half a second and cancels on a reverse flick', () => {
  const state = {};
  const long = { ...original, momentum: 1, wisps: 1 };
  sample(state, turn, long);
  for (let i = 0; i < 30; i++) sample(state, still, long);
  assert.ok(sample(state, still, long).vx > 0);
  const reverse = sample(state, { ...turn, dx: -3 }, long);
  assert.equal(reverse.vx, -180);
  assert.ok(reverse.wisp < 0);
  assert.ok(sample(state, still, long).vx < 0);
});

test('the tiny spring correction at landing does not reverse a visible trail', () => {
  const state = {};
  const coast = { ...motion.waterDefaults, momentum: 0.5 };
  sample(state, turn, coast);
  const bounce = sample(state, { ...turn, dx: -0.2 }, coast);
  assert.ok(bounce.vx > 0 && bounce.wisp > 0);
});

test('disabling push, pausing or viewing a project clears stored motion', () => {
  for (const [input, options] of [
    [turn, { ...original, strength: 0, wisps: 1, momentum: 1 }],
    [{ ...turn, live: false }],
  ]) {
    const state = {};
    sample(state, turn);
    const off = sample(state, input, options);
    assert.equal(off.vx, 0);
    assert.equal(off.vy, 0);
    assert.equal(off.wisp, 0);
    assert.equal(sample(state, still).vx, 0);
  }
});

test('the right arrow advances the count and moves the front card and water right, including at wraparound', () => {
  const path = motion.ring(280, 210, 0.215, 0.17);
  for (const from of [0, 2, 5, 6, -1]) {
    for (const direction of [1, -1]) {
      const before = motion.cardAngle((from + 6) % 6, from, 1, 0, 0);
      const after = motion.cardAngle((from + 6) % 6, from + direction, 1, 0, 0);
      const dx = motion.wrapRadians(after - before) * 200;
      assert.equal(Math.sign(path(after, {}).x - path(before, {}).x), direction);
      assert.equal(Math.sign(sample({}, { ...turn, dx }).vx), direction);
      const next = motion.cardAngle((from + direction + 12) % 6, from + direction, 1, 0, 0);
      assert.ok(Math.abs(motion.wrapRadians(next)) < 1e-6);
    }
  }
});

test('fresh and reset wisps match an explicit 45% setting for a turn', () => {
  const manual = sample({}, turn, { ...original, wisps: 0.45 });
  assert.equal(sample({}, turn).wisp, manual.wisp);
});

const slot = Math.PI / 3;

test('flicking the cursor only stirs locally', () => {
  const cursor = { x: 0.03, y: 0.5, t: 0 };
  for (let i = 0; i < 60; i++) {
    const pointer = { active: true, x: i % 2 ? 0.03 : 0.97, y: 0.5 };
    const { vx, vy } = motion.cursorFlow(cursor, pointer, 0.13, false);
    assert.ok(Math.abs(vx) > 0 && Math.abs(vx) <= 0.0120001);
    assert.equal(vy, 0);
  }
});

test('an orb grab produces no cursor wake during the gesture or on release', () => {
  const cursor = { x: 0.25, y: 0.7, t: 1 };
  const pointer = { active: true, x: 0.93, y: 0.2 };
  const idle = { vx: 0, vy: 0 };
  assert.deepEqual(motion.cursorFlow(cursor, pointer, 0.13, true), idle);
  assert.deepEqual(motion.cursorFlow(cursor, pointer, 0.13, false), idle);
  // A drag can also end before the next water frame.
  pointer.x = 0.07;
  pointer.reset = true;
  assert.deepEqual(motion.cursorFlow(cursor, pointer, 0.13, false), idle);
  pointer.x = 0.09;
  assert.ok(motion.cursorFlow(cursor, pointer, 0.13, false).vx > 0);
});

test('a long drag beyond a locked orb pushes exactly as much water as one project turn', () => {
  const run = (dx) => {
    const m = { spot: 0, velocity: 0 },
      state = {};
    return Array.from({ length: 90 }, () => {
      const start = m.spot;
      motion.moveLocked(m, Math.min(dx / 200, 1), frame, true);
      const angle = (m.spot - start) * slot;
      return sample(state, { ...turn, locked: true, dx: angle * turn.radius, turning: !!angle }).vx;
    });
  };
  const normal = run(200),
    far = run(2000);
  assert.deepEqual(normal, far);
  assert.ok(far[0] > 0 && far.at(-1) === 0);
});

test('sustained spins and reversals produce only the original rotation-driven force at every frame rate', () => {
  for (const hz of [30, 60, 120]) {
    const spin = motion.freeSpin(0),
      state = {},
      press = { lastX: 0, lastY: 0, distance: 0 };
    for (const speed of [150, 1000, 4000, -1100, 0]) {
      for (let i = 0; i < hz; i++) {
        const before = spin.position;
        motion.dragSpin(spin, press, press.lastX + speed / hz, press.lastY + 5);
        motion.advanceSpin(spin, 1 / hz, 0, true);
        const delta = (spin.position - before) * slot;
        const flow = sample(
          state,
          { ...turn, dx: delta * turn.radius, dy: 0, turning: !!delta },
          undefined,
          1 / hz,
        );
        assert.ok(Math.abs(flow.vx - speed * 0.006 * turn.radius) < 1e-7);
        assert.equal(flow.vy, 0);
      }
    }
    assert.equal(sample(state, still).vx, 0);
  }
});

test('a released spin pushes the water by exactly the distance the orbit travels, once', () => {
  const spin = motion.freeSpin(-3),
    state = {},
    press = { lastX: 0, lastY: 0, distance: 0 };
  motion.dragSpin(spin, press, 40, -100);
  motion.advanceSpin(spin, frame, 0, true);
  const from = spin.position;
  let travelled = 0;
  for (let i = 0; i < 90; i++) {
    const before = spin.position;
    motion.advanceSpin(spin, frame, 0);
    const dx = (spin.position - before) * slot * turn.radius;
    travelled += sample(state, { ...turn, dx, dy: 0 }).vx * frame;
  }
  assert.ok(Math.abs(travelled - (spin.position - from) * slot * turn.radius) < 1e-7);
});
