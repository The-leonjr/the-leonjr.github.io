import test from 'node:test';
import assert from 'node:assert/strict';
import * as motion from './path.mjs';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} should be close to ${b}`);

test('a release outside the tag or a lost window focus ends the gesture, never a different pointer', () => {
  const gesture = { press: { id: 8 }, drag: 0.5, suppress: true, spin: { speed: -5 } };
  motion.cancelPress(gesture, { type: 'pointerup', pointerId: 2 });
  assert.equal(gesture.press.id, 8);
  motion.cancelPress(gesture, { type: 'pointerup', pointerId: 8 });
  assert.equal(gesture.press, null);
  assert.equal(gesture.drag, 0);
  assert.equal(gesture.suppress, false);
  assert.equal(gesture.spin.speed, 0);
  gesture.press = { id: 1 };
  motion.cancelPress(gesture, { type: 'blur' });
  assert.equal(gesture.press, null);
  gesture.spin.speed = 4;
  motion.cancelPress(gesture, { type: 'pointerup', pointerId: 1 });
  assert.equal(gesture.spin.speed, 4, 'normal release already handed motion to the coast');
});

test('unlock preserves the current angle, including the visible sway between cards', () => {
  const initial = motion.freeSpin(-2, 0.135);
  near((initial.position * Math.PI) / 3, (-2 * Math.PI) / 3 + 0.135);
  near(initial.speed, 0);
});

const slot = Math.PI / 3;
const pointer = () => ({ lastX: 0, lastY: 0, distance: 0 });

test('free spin tracks every pixel at the original sensitivity with no catch-up frames', () => {
  for (const dx of [-2000, -100, -2, 2, 100, 2000]) {
    const spin = motion.freeSpin(0);
    motion.dragSpin(spin, pointer(), dx, 0);
    near(spin.position * slot, dx * 0.006);
    motion.advanceSpin(spin, 1 / 60, 0, true);
    near(spin.position * slot, dx * 0.006);
    near(motion.surfaceTurn(spin.position, 0, 0.28, 1), dx * 0.006 * 0.28);
    motion.advanceSpin(spin, 1 / 60, 0, true);
    near(spin.speed, 0);
    motion.advanceSpin(spin, 1, 0);
    near(spin.position * slot, dx * 0.006);
  }
});

test('diagonals use their full horizontal component and vertical drags cannot turn or open a card', () => {
  for (const dx of [-100, 0, 100])
    for (const dy of [-280, -100, 100, 280]) {
      const spin = motion.freeSpin(0),
        press = pointer();
      for (let i = 1; i <= 20; i++) {
        const dragged = motion.dragSpin(spin, press, (dx * i) / 20, (dy * i) / 20);
        motion.advanceSpin(spin, 1 / 60, 0, true);
        near(spin.position * slot, (0.006 * dx * i) / 20);
        if (i === 20) assert.equal(dragged, true);
      }
    }
  const spin = motion.freeSpin(0),
    press = pointer();
  assert.equal(motion.dragSpin(spin, press, 2, 3), false);
  assert.equal(motion.dragSpin(spin, press, 0, 0), true);
  near(spin.position, 0);
});

test('unlocked idle follows the original ring and globe rates, with no snapping on hover', () => {
  const spin = motion.freeSpin(0.35);
  motion.advanceSpin(spin, 1, motion.freeRate(0.2));
  near((spin.position - 0.35) * slot, 0.2);
  near(motion.surfaceTurn(spin.position - 0.35, 1, 0.28, 1), 0.096);
  const anchor = spin.position;
  motion.advanceSpin(spin, 1, 0);
  near(spin.position, anchor);
});

test('continuous drags can cross multiple revolutions and relock at the nearest card', () => {
  for (const sign of [-1, 1]) {
    const spin = motion.freeSpin(0.25),
      press = pointer();
    for (let i = 1; i <= 240; i++) {
      motion.dragSpin(spin, press, (sign * 12.36 * slot * i) / (0.006 * 240), i * 0.3);
      motion.advanceSpin(spin, 1 / 60, 0, true);
    }
    motion.advanceSpin(spin, 1 / 60, 0, true);
    motion.advanceSpin(spin, 1, 0);
    near(spin.position, 0.25 + sign * 12.36);
    assert.equal(motion.frontProject(spin), sign === 1 ? 13 : -12);
  }
});

test('slow and fast releases match the original at 60 Hz and travel equally far at 30 and 120 Hz', () => {
  for (const pixelsPerSecond of [-1800, -150, 150, 1800]) {
    for (const hz of [30, 60, 120]) {
      const spin = motion.freeSpin(0),
        press = pointer();
      for (let i = 1; i <= hz / 5; i++) {
        motion.dragSpin(spin, press, (pixelsPerSecond * i) / hz, 0);
        motion.advanceSpin(spin, 1 / hz, 0, true);
      }
      const released = spin.position;
      near(released * slot, pixelsPerSecond * 0.2 * 0.006);
      let reference = 0,
        frameTravel = (pixelsPerSecond * 0.006) / 60;
      for (let i = 0; i < 60; i++) {
        reference += frameTravel;
        frameTravel *= 0.93;
      }
      for (let i = 0; i < hz; i++) motion.advanceSpin(spin, 1 / hz, 0);
      near((spin.position - released) * slot, reference);
      near(spin.speed * slot, frameTravel * 60);
    }
  }
});

test('multiple pointer events in a frame give one net turn and a regrab stops the coast', () => {
  const spin = motion.freeSpin(0),
    press = pointer();
  for (const x of [40, 70, 100, 85]) motion.dragSpin(spin, press, x, 0);
  motion.advanceSpin(spin, 1 / 60, 0, true);
  motion.advanceSpin(spin, 1 / 60, 0);
  near(spin.position * slot, 2 * 85 * 0.006);
  motion.stopSpin(spin);
  const after = spin.position;
  motion.advanceSpin(spin, 0.5, 0);
  near(spin.position, after);
});

test('spamming unlocked Next never stacks impulses, and reversing stops the old push', () => {
  for (const sign of [-1, 1]) {
    const spin = motion.freeSpin(0);
    for (let n = 0; n < 50; n++) motion.pushSpin(spin, sign);
    assert.ok(Math.abs(spin.speed) <= 3.2);
    motion.advanceSpin(spin, 0.1, 0);
    const pos = spin.position;
    motion.pushSpin(spin, -sign);
    motion.advanceSpin(spin, 0.1, 0);
    assert.ok((spin.position - pos) * sign < 0);
    motion.advanceSpin(spin, 4, 0);
    near(spin.position, pos - sign);
  }
});

test('locked drags gain 35% of travel and stop at one project', () => {
  for (const sign of [-1, 1]) {
    near(motion.lockedDrag(sign * 40, 100), sign * 0.54);
    near(motion.lockedDrag(sign * 150, 100), sign);
    const m = { spot: 0, velocity: 0 };
    motion.moveLocked(m, sign, 1 / 60, true);
    near(m.spot, (sign * 5.4) / 60);
  }
});

test('locked arrows run the original spring 35% faster and free arrows stay at 3.2', () => {
  const m = { spot: 0, velocity: 0 };
  motion.moveLocked(m, 1, 1 / 162, false);
  near(m.spot, 112 / (120 * 120));
  const spin = motion.freeSpin(0);
  motion.pushSpin(spin, 1);
  near(spin.speed, 3.2);
});

test('held Next and hard locked swipes stay close to the visible project and settle', () => {
  for (const hz of [30, 60, 120])
    for (const sign of [-1, 1]) {
      const m = { spot: 0, velocity: 0 };
      let target = 0;
      for (let n = 0; n < 3 * hz; n++) {
        if (n < hz) for (let burst = 0; burst < 10; burst++) target = motion.stepTarget(m.spot, target, sign);
        const prev = m.spot;
        motion.moveLocked(m, target, 1 / hz, false);
        assert.ok(Math.abs(m.spot - prev) <= 5.4 / hz + 1e-8);
        assert.ok(Math.abs(target - m.spot) <= 1.26);
      }
      assert.ok(sign * target >= 2 && sign * target <= 5);
      near(m.spot, target);
      const dest = motion.swipeTarget(m.spot, sign * 12);
      assert.equal(dest, target + sign);
      motion.moveLocked(m, m.spot + 100, 1 / hz, true);
      assert.ok(Math.abs(m.spot - target) <= 5.4 / hz + 1e-8);
      assert.equal(motion.stepTarget(0.2, 1, -1), 0);
    }
});

test('an immediate reversal starts moving toward the new card on the very next frame', () => {
  const m = { spot: 0, velocity: 0 };
  for (let i = 0; i < 6; i++) motion.moveLocked(m, 1, 1 / 60, false);
  const at = m.spot;
  motion.moveLocked(m, motion.stepTarget(m.spot, 1, -1), 1 / 60, false);
  assert.ok(m.spot < at);
});

test('cancelling a hard drag drops momentum without reversing any movement', () => {
  const spin = motion.freeSpin(4);
  motion.dragSpin(spin, pointer(), -160, 0);
  motion.advanceSpin(spin, 1 / 60, 0, true);
  motion.cancelPress({ press: { id: 1 }, spin }, { type: 'blur' });
  motion.advanceSpin(spin, 0.25, 0);
  near(spin.position, 4 - (160 * 0.006) / slot);
});

test('the resting orb keeps the live rotation rate and one grid throughout the reveal', () => {
  for (const d of [267.15, 327, 454.7, 614]) {
    let yaw = 0;
    const rows = new Set();
    for (let n = 0; n < 900; n++) {
      const q = motion.sat((n - 420) / 55);
      const pose = motion.orbPose(d, q, 0, d < 300);
      rows.add(Math.round((Math.PI * pose.radius) / pose.cell));
      if (q === 0) near(pose.diameter, d);
      if (q === 1) near(pose.diameter, d * 0.81);
      const delta = motion.surfaceTurn(0, 1 / 60, 0.28, 1, 0.09);
      assert.ok(delta > 0);
      yaw += delta;
    }
    assert.equal(rows.size, 1);
    near(yaw, 15 * 0.0652);
  }
});

test('a reversal immediately changes direction and never pulls back to a card', () => {
  const spin = motion.freeSpin(4),
    press = pointer();
  motion.dragSpin(spin, press, 180, 0);
  motion.advanceSpin(spin, 1 / 60, 0, true);
  const before = spin.position;
  motion.dragSpin(spin, press, 160, 60);
  assert.ok(spin.position < before);
  motion.advanceSpin(spin, 1 / 60, 0, true);
  assert.ok(spin.speed < 0);
  const released = spin.position;
  motion.advanceSpin(spin, 3, 0);
  assert.ok(spin.position < released);
  assert.notEqual(spin.position, Math.round(spin.position));
});

test('free arrows push in the indicated direction and paused controls work without momentum', () => {
  const spin = motion.freeSpin(-0.25);
  motion.pushSpin(spin, 1);
  motion.advanceSpin(spin, 0.1, 0);
  assert.ok(spin.position > -0.25);
  const turn = spin.position;
  motion.pushSpin(spin, -1);
  motion.advanceSpin(spin, 0.1, 0);
  assert.ok(spin.position < turn);
  const before = spin.position;
  motion.pushSpin(spin, 1, true);
  motion.advanceSpin(spin, 1, 0);
  near(spin.position, before + 1);
});
