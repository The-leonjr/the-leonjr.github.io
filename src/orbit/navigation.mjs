// Coalesce only the animation. Keep the destination of every press, even
// when several arrive before the outgoing cover has left the screen.
export const queueTurn = (queued, direction, count) => ((queued || 0) + direction) % count;

export function restoreFocus(target, top, bottom) {
  if (!target) return;
  const rect = target.getBoundingClientRect();
  if (rect.bottom > bottom || rect.top < top) target.scrollIntoView({ block: 'center', behavior: 'instant' });
  target.focus({ preventScroll: true });
}

// A history traversal can return to this URL while the previous animation
// is still finishing. Keep the visible page and cancel only its queued exit.
export function keepProject(m, index) {
  if (m.selected !== index || !m.to) return false;
  if (m.pendingBack) {
    m.pendingBack = false;
    if (m.gather) m.gather.run = () => {};
  }
  return true;
}

// The fixed header and dialog root are outside the scrolling page. Only
// route reading keys here when focus isn't already inside that page.
export function pageOffset(key, page) {
  const end = Math.max(0, page.scrollHeight - page.clientHeight);
  const stride = page.clientHeight * 0.875;
  let at = page.scrollTop;
  switch (key) {
    case 'Home':
      return 0;
    case 'End':
      return end;
    case 'ArrowDown':
      at += 44;
      break;
    case 'ArrowUp':
      at -= 44;
      break;
    case 'PageDown':
      at += stride;
      break;
    case 'PageUp':
      at -= stride;
      break;
    default:
      return null;
  }
  return Math.min(end, Math.max(0, at));
}
