export const mix = (a, b, x) => a + (b - a) * x;
export const sat = (t) => Math.max(0, Math.min(1, t));
export const smooth = (t) => {
  t = sat(t);
  return t * t * (3 - 2 * t);
};
export const follow = (old, goal, k, dt) => mix(old, goal, 1 - Math.exp(-k * dt));
export const wrapRadians = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function springStep(t) {
  const beyond = Math.sin(Math.PI * smooth((t - 0.555) / 0.445));
  return smooth(t / 0.774) + 0.034 * beyond;
}
export function coverFlight(l, leaving) {
  return leaving ? 1 - liftCurve(1 - l) : liftCurve(l);
}
export const liftCurve = (t) => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const k = t * t * (2 - t);
  return (
    (1 - (1 + 6 * k) * Math.exp(-7.7 * k) * Math.cos(k * 5.12)) / (1 - 7 * Math.exp(-7.7) * Math.cos(5.12))
  );
};
// There is only one path in world space. The dots and the moving card centres sample it directly.
export function ring(radius, depth, pitch, lean) {
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    cr = Math.cos(lean),
    sr = Math.sin(lean);
  return (u, out) => {
    const x = radius * Math.sin(u),
      z = depth * Math.cos(u);
    out.x = cr * x + sr * sp * z;
    out.y = sr * x - cr * sp * z;
    out.z = cp * z;
    return out;
  };
}
// The next number waits on the left so the right arrow turns the front to the right.
export const peekSide = (i) => (i === 5 ? 1 : i === 1 ? -1 : 0);
export function cardAngle(i, focus, q, drift, spread) {
  const index = i > 3 ? i - 6 : i;
  const stack = drift + peekSide(i) * spread;
  const end = ((focus - index) * Math.PI) / 3;
  return mix(stack, end, q);
}

// One unit of travel is one card spacing. Only the caption and the lock
// need a whole number. Keeping the angle continuous also preserves the wake.
const slot = Math.PI / 3;
const limit = (n, bound) => Math.max(-bound, Math.min(bound, n));
const lockedRate = 4,
  arrowRate = 3.2;
const lockedBoost = 1.35;
export const lockedDrag = (dx, stride) => limit((dx * lockedBoost) / stride, 1);
const retain = 0.93; // Original horizontal velocity remaining after one 60 Hz frame.
export function freeSpin(position, sway = 0) {
  position += sway / slot;
  return { position, sampled: position, speed: 0, arrow: false };
}
export const freeRate = (rate) => rate / slot;
export const surfaceTurn = (distance, dt, orbFollow, dir, idle = 0) =>
  distance * slot * orbFollow + dir * (0.04 + idle * orbFollow) * dt;
export const frontProject = (spin) => Math.round(spin.position);

export const cameraDistance = (d) => 3.95 * d;
// Scale the character cells with the projected radius. The original shader
// rounds radius / cell to whole rows, so the ratio should only change on resize.
export function orbPose(d, q, vanish, mobile) {
  const ratio = (1 - 0.19 * q - 0.044 * Math.sin(2 * Math.PI * q)) * (1 - 0.21 * vanish);
  const diameter = d * ratio;
  const focal = cameraDistance(d);
  const radius = (diameter * 0.5) / Math.hypot(1, diameter / (2 * focal));
  const restRadius = (d * 0.5) / Math.hypot(1, d / (2 * focal));
  const rows = Math.round((Math.PI * restRadius) / (mobile ? 10 : 13));
  return { diameter, radius, cell: (Math.PI * radius) / Math.max(18, rows) };
}

// A second turn can start in the last quarter of the current one. Reversals
// always take effect, without a backlog of destinations to play through.
export const stepTarget = (spot, index, dir) => (dir * (index - spot) > 0.25 ? index : index + dir);
export const swipeTarget = (start, drag) => Math.round(start) + (Math.abs(drag) > 0.15 ? Math.sign(drag) : 0);
export function moveLocked(m, target, dt, dragging) {
  // Run the same spring on a faster clock only while snapped to the project grid.
  dt *= lockedBoost;
  if (dragging) {
    m.velocity = 0;
    m.spot += limit(target - m.spot, lockedRate * dt);
    return;
  }
  if (m.velocity * (target - m.spot) <= 0) m.velocity = 0;
  const steps = Math.max(1, Math.ceil(dt * 120)),
    h = dt / steps;
  for (let i = 0; i < steps; i++) {
    m.velocity = limit(m.velocity + ((target - m.spot) * 112 - 20 * m.velocity) * h, lockedRate);
    m.spot += m.velocity * h;
  }
  if (Math.abs(m.spot - target) < 0.0002 && Math.abs(m.velocity) < 0.001) {
    m.spot = target;
    m.velocity = 0;
  }
}

export function stopSpin(spin) {
  spin.sampled = spin.position;
  spin.speed = 0;
  spin.arrow = false;
}
export function cancelPress(m, event) {
  if (!m.press || (event.type !== 'blur' && event.pointerId !== m.press.id)) return;
  if (m.spin) stopSpin(m.spin);
  m.press = null;
  m.drag = 0;
  m.suppress = false;
}
export function dragSpin(spin, press, x, y) {
  // The click threshold is independent of rotation. Every horizontal pixel
  // counts, including the horizontal component of a steep diagonal.
  const dx = x - press.lastX;
  press.distance += Math.abs(dx) + Math.abs(y - press.lastY);
  press.lastX = x;
  press.lastY = y;
  spin.position += (dx * 0.006) / slot;
  if (dx * spin.speed < 0) spin.speed = 0;
  return press.distance > 6;
}
export function pushSpin(spin, dir, still = false) {
  stopSpin(spin);
  if (still) {
    spin.position += dir;
    spin.sampled = spin.position;
    return;
  }
  spin.arrow = true;
  spin.speed = dir * arrowRate;
}
export function advanceSpin(spin, dt, idle, held = false) {
  if (dt <= 0) return;
  if (held) {
    // Like the live sphere, a stationary frame during a grab kills the flick.
    spin.speed = (spin.position - spin.sampled) / dt;
  } else {
    // Sum the original geometric decay for fractional 60 Hz frames. Arrows
    // retain their one-card impulse without accumulating repeated clicks.
    const rate = spin.arrow ? arrowRate : 60 * (1 - retain);
    const decay = spin.arrow ? Math.exp(-arrowRate * dt) : retain ** (60 * dt);
    const next = Math.abs(spin.speed * decay) < (spin.arrow ? 0.001 : 1e-6) ? 0 : spin.speed * decay;
    spin.position += (spin.speed - next) / rate + idle * dt;
    spin.speed = next;
  }
  spin.sampled = spin.position;
}

export const waterDefaults = Object.freeze({ strength: 1, wisps: 0.45, momentum: 0 });
const lockedWaterBoost = 1.5;

// The brush only affects the small area around the cursor. Follow the pointer
// silently during a grab so the brush doesn't race to catch up on release.
export function cursorFlow(s, p, lag, quiet) {
  const side = p.x > 0.5 ? 0.78 : 0.22;
  const x = p.active ? p.x : side + Math.cos(s.t * 0.15) * 0.12;
  const y = p.active ? p.y : 0.55 + Math.sin(s.t * 0.23) * 0.25;
  if (quiet || p.reset) {
    s.x = x;
    s.y = y;
    p.reset = false;
    return { vx: 0, vy: 0 };
  }
  const dx = (x - s.x) * lag,
    dy = (y - s.y) * lag;
  s.x += dx;
  s.y += dy;
  const gain = Math.min(p.active ? 1 : 0.35, 0.012 / Math.max(0.012, Math.hypot(dx, dy)));
  return { vx: dx * gain, vy: dy * gain };
}

// The ring reports CSS pixels per frame. Keep the extra coast in radians per
// second so a phone and a large monitor get the same release timing.
export function orbitWater(state, orb, dt, settings = waterDefaults) {
  const { strength, wisps, momentum } = settings;
  if (!orb.live || !strength || !orb.radius || dt <= 0 || dt > 0.25) {
    state.peak = state.age = state.travel = 0;
    return { vx: 0, vy: 0, wisp: 0, travel: 0 };
  }
  const seconds = Math.max(dt, 1 / 240);
  const vx = orb.dx / seconds,
    vy = orb.dy / seconds;
  const spin = orb.turning ? vx / orb.radius : 0;
  // Ignore the small backward correction as a card's spring settles.
  const speed = Math.abs(spin) < 0.22 ? 0 : Math.max(-12, Math.min(12, spin));
  const age = (state.age || 0) + seconds;
  let drift = momentum ? (state.peak || 0) * sat(1 - age / momentum) ** 2 : 0;
  if (speed * drift < 0 || Math.abs(speed) >= Math.abs(drift)) {
    state.peak = momentum ? speed : 0;
    state.age = 0;
    drift = speed;
  } else state.age = age;

  // Add only the part of the fading impulse that the ring no longer supplies.
  // Small idle sways still stir the original wash, without new pigment.
  const coast = (drift - speed) * 0.48;
  // Boost the direct push only. Wisps and momentum follow the actual rotation.
  const turnStrength = orb.locked ? strength * lockedWaterBoost : strength;
  const gain = orb.turning ? turnStrength : Math.min(strength, 1);
  const flow = speed + coast;
  state.travel = (state.travel || 0) + Math.abs(flow) * seconds;
  const wisp = wisps * Math.sign(flow) * (1 - Math.exp(-Math.abs(flow) * strength * 0.24));
  return { vx: vx * gain + coast * orb.radius * strength, vy: vy * gain, wisp, travel: state.travel };
}
