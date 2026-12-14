import test from 'node:test';
import assert from 'node:assert/strict';
import * as nav from './navigation.mjs';

test('rapid presses keep their intended destination and opposite presses cancel', () => {
  // MemeMatch to AnalyseTS is already moving when two more presses arrive.
  let queue = nav.queueTurn(0, 1, 6);
  queue = nav.queueTurn(queue, 1, 6);
  assert.equal(2 + queue, 4);
  assert.equal(nav.queueTurn(queue, -1, 6), 1);
  assert.equal(nav.queueTurn(1, -1, 6), 0);
  assert.equal(Math.abs(nav.queueTurn(-5, -1, 6)), 0);
});

test('Back to work brings an off-screen link into view without disturbing an onscreen card', () => {
  const restore = {
    focus: () => {},
    getBoundingClientRect: () => ({ top: 1308, bottom: 1352 }),
    scrollIntoView: () => calls++,
  };
  let calls = 0;
  nav.restoreFocus(restore, 56, 679);
  assert.equal(calls, 1);
  restore.getBoundingClientRect = () => ({ top: 455, bottom: 499 });
  nav.restoreFocus(restore, 56, 679);
  assert.equal(calls, 1);
  restore.getBoundingClientRect = () => ({ top: 15, bottom: 59 });
  nav.restoreFocus(restore, 56, 679);
  assert.equal(calls, 2);
});

test('Forward during a project exchange cancels a pending Back without restarting the spring', () => {
  const m = { selected: 1, to: 1, pendingBack: true, change: { a: 0, b: 1 } };
  assert.equal(nav.keepProject(m, 1), true);
  assert.equal(m.pendingBack, false);
  assert.deepEqual(m.change, { a: 0, b: 1 });
});

test('Forward during a scrolled exit cancels the delayed close and keeps the correct project', () => {
  let closed = false;
  const m = {
    selected: 4,
    to: 1,
    pendingBack: true,
    gather: {
      run: () => {
        closed = true;
      },
    },
  };
  assert.equal(nav.keepProject(m, 4), true);
  m.gather.run();
  assert.equal(closed, false);
  assert.equal(m.pendingBack, false);
  assert.equal(nav.keepProject(m, 3), false);
  assert.equal(nav.keepProject({ ...m, to: 0 }, 4), false);
});

test('paging keys work from the dialog header and stop at either end', () => {
  const page = { scrollTop: 0, clientHeight: 560, scrollHeight: 2300 };
  const down = nav.pageOffset('PageDown', page);
  assert.ok(down > 420 && down < 560);
  page.scrollTop = down;
  assert.equal(nav.pageOffset('PageUp', page), 0);
  assert.equal(nav.pageOffset('Home', page), 0);
  assert.equal(nav.pageOffset('End', page), 1740);
  page.scrollTop = 1720;
  assert.equal(nav.pageOffset('ArrowDown', page), 1740);
  assert.ok(nav.pageOffset('ArrowUp', page) < 1720);
  for (const key of ['Tab', 'ArrowRight', 'ArrowLeft', 'Enter', 'Escape']) {
    assert.equal(nav.pageOffset(key, page), null);
  }
});
