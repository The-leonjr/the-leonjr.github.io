import * as T from 'three';
import { createAsciiOrb } from '../three/asciiOrb.js';
import { sphereStir } from '../stir.js';
import { params } from '../tune.js';
import { byId, sphereOrder } from '../data/projects.js';
import { makeInk, makePapers } from './paper.js';
import {
  sat,
  mix,
  wrapRadians,
  smooth,
  follow,
  coverFlight,
  ring,
  cardAngle,
  peekSide,
  advanceSpin,
  frontProject,
  surfaceTurn,
  moveLocked,
  freeRate,
  stopSpin,
  orbPose,
  cameraDistance,
} from './path.mjs';
import { exchange, gather, paintCase } from './exchange.js';
const { sin, cos, PI, abs, min, max } = Math;
const place = (el, x, y, extra = '') =>
  (el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-50%) ' + extra);
const clamp = (x) => Math.max(-1, Math.min(1, x));
function fallback(host) {
  const shape = document.createElement('div');
  shape.className = 'flat paper-fallback';
  host.append(shape);
  const images = sphereOrder.map((id) => {
    const img = new Image();
    img.src = byId[id].cover;
    img.className = 'flat-print';
    host.append(img);
    return img;
  });
  return { shape, images };
}
export function animateDeck(stage, host, sheet, m, gl) {
  const grab = stage.querySelector('.grab'),
    label = stage.querySelector('.tag-anchor'),
    caption = stage.querySelector('.caption');
  const lock = stage.querySelector('.spin-lock'),
    nav = stage.closest('.home-ui').querySelector('.site-header nav');
  const canvas = host.querySelector('canvas');
  let renderer, orb, papers, ink, flat;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(30, 1, 0.1, 20000);
  if (gl)
    try {
      renderer = new T.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
      renderer.setClearColor(0, 0);
      orb = createAsciiOrb();
      scene.add(orb.group);
      const film = orb.mesh.material;
      film.uniforms.uFade = { value: 1 };
      film.fragmentShader =
        'uniform highp float uFade;\n' + film.fragmentShader.replace(/}\s*$/, 'gl_FragColor.a *= uFade;\n}');
      ink = makeInk(scene);
      papers = makePapers(scene);
    } catch (e) {
      renderer = null;
    }
  if (!renderer) flat = fallback(host);
  const ray = new T.Raycaster(),
    pt = new T.Vector2(),
    goal = new T.Vector3(),
    identity = new T.Quaternion();
  const entries = papers ? [orb.mesh, ...papers.sheets.map((a) => a.paper)] : [];
  let W, H, w, h, cx, cy, d, mobile, capY, focal, box, stageBox, raf;
  function measure() {
    box = host.getBoundingClientRect();
    stageBox = stage.getBoundingClientRect();
    W = box.width;
    H = box.height;
    w = stageBox.width;
    h = stageBox.height;
    if (!h || !w) return;
    mobile = matchMedia('(max-width:820px)').matches;
    const top = mobile ? 0 : h < 625 ? 65 : 80,
      space = h - top - (mobile ? 0 : 24);
    d = min(w * (mobile ? 0.685 : 0.384), space * (mobile ? 0.747 : 0.812), 614);
    cx = w * (mobile ? 0.5 : 0.659);
    cy = top + space * (mobile ? 0.483 : 0.467);
    capY = min(h - (mobile ? 46 : 56), cy + d * (mobile ? 0.377 : 0.375) + (mobile ? 48 : 54));
    focal = cameraDistance(d);
    m.stride = max(156, d * 0.53);
    if (renderer) {
      renderer.setSize(W, H, false);
      cam.position.set(0, 0, focal);
      cam.far = focal * 4;
      cam.near = focal * 0.09;
      cam.fov = (2 * Math.atan(H / (focal * 2)) * 180) / PI;
    }
    grab.style.width = min(w, d * 1.94) + 'px';
    grab.style.height = d * 1.07 + 'px';
    // Keep the button centred except when a short desktop window puts it beside the nav.
    const lockY = max(16, cy - d * 0.49 - (mobile ? 26 : 32));
    const menu = nav.getBoundingClientRect();
    const beside = !mobile && lockY - lock.offsetHeight / 2 < menu.bottom - stageBox.top + 14;
    const lockX = beside ? min(cx, menu.left - stageBox.left - lock.offsetWidth / 2 - 16) : cx;
    place(lock, lockX, lockY);
  }
  const observer = new ResizeObserver(measure);
  observer.observe(stage);
  observer.observe(host);
  observer.observe(nav);
  measure();
  const pointer = { x: 0, y: 0, active: false, over: false };
  const point = (e) => {
    if (e.pointerType === 'touch') return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
    pointer.over = !!e.target.closest?.('.grab');
  };
  const forget = () => {
    pointer.active = false;
    pointer.over = false;
  };
  window.addEventListener('pointermove', point, { passive: true });
  window.addEventListener('blur', forget);
  document.documentElement.addEventListener('pointerleave', forget);
  m.pick = (x, y) => {
    if (!renderer) {
      let front = -1,
        rank = -1;
      flat.images.forEach((img, i) => {
        if (img.hidden || Number(img.style.zIndex) < rank) return;
        const b = img.getBoundingClientRect();
        if (x > b.left && x < b.right && y > b.top && y < b.bottom) {
          front = i;
          rank = Number(img.style.zIndex);
        }
      });
      return front;
    }
    pt.set(((x - box.left) * 2) / W - 1, 1 - (2 * (y - box.top)) / H);
    ray.setFromCamera(pt, cam);
    let top = -1,
      best = -1;
    for (const item of ray.intersectObjects(entries, false)) {
      const o = item.object;
      if (o === orb.mesh) break;
      const idx = o.userData.index;
      if (!o.visible || !papers.sheets[idx].hittable) continue;
      if (o.renderOrder > best) {
        top = idx;
        best = o.renderOrder;
      }
    }
    return top;
  };
  let last = performance.now(),
    time = 0,
    phaseTime = 0,
    hover = -1;
  let wasGoal = false,
    wasLive = false,
    freeBlend = 0,
    spin = -0.29 * params.orbFollow;
  const hero = stage.closest('.orbit-hero');
  const plane = new T.Quaternion(),
    orient = new T.Quaternion(),
    eu = new T.Euler();
  function draw(now) {
    raf = requestAnimationFrame(draw);
    const dt = Math.min(0.05, Math.max(0, (now - last) * 0.001));
    last = now;
    const panel = sheet.current;
    if (m.gather) {
      gather(m, now);
      return;
    }
    if (m.change) {
      exchange(m, now, panel, host, { W, H, renderer, scene, cam, orb, ink, papers, box });
      return;
    }
    if (m.to === 1 && m.layer === 1 && panel?.style.getPropertyValue('--photo') === '1') {
      m.finishQueue();
      return;
    }
    if (m.selected >= 0 && panel) {
      const t = m.duration ? sat((now - m.stamp) / m.duration) : 1;
      m.layer = mix(m.from, m.to, t);
      if (!m.to && t >= 1) {
        m.layer = 0;
        m.endTravel();
      }
    }
    const l = m.layer,
      detail = m.selected >= 0,
      leaving = detail && m.to === 0 && !m.shortCut;
    // Once the project fills the viewport, make room underneath it for the whole orbit.
    // A keyboard or touch user may have opened the link with just the caption in view.
    if (detail && l === 1 && m.origin === 'orbit') {
      const r = stage.getBoundingClientRect();
      const topLimit = panel?.getBoundingClientRect().top || 0;
      const top = Math.max(0, window.scrollY + r.top - topLimit);
      const bottom = Math.max(0, window.scrollY + r.bottom - window.innerHeight + 8);
      const nextScroll = Math.min(top, bottom);
      if (Math.abs(window.scrollY - nextScroll) > 1)
        window.scrollTo({ top: nextScroll, behavior: 'instant' });
    }
    const flying = detail && !m.skip && !!renderer;
    const flight = flying ? coverFlight(l, leaving) : 0;
    const fraction = leaving ? 1 - l : l;
    const vanish = leaving ? 1 - smooth((fraction - 0.095) / 0.54) : smooth((l - 0.028) / 0.52);
    const join = flying ? smooth((l - 0.862) / 0.138) : smooth(l * 1.12);
    if (detail && l >= 0.7 && m.goal && m.origin === 'orbit') {
      m.spot = m.index;
      m.velocity = 0;
    }
    if (detail) {
      // The water can already be moving while both sets of text are out of the way.
      const away = leaving ? 1 - smooth((fraction - 0.29) / 0.36) : smooth(l / 0.385);
      hero.style.setProperty('--away', away);
      paintCase(m, 1, leaving ? 1 - smooth((fraction - 0.07) / 0.56) : smooth(l * 1.58));
    } else if (sphereStir.paint || m.wasReading) {
      hero.style.removeProperty('--away');
      paintCase(m, 0, 0);
    }
    m.wasReading = detail;
    let frame = null;
    if (detail && panel) {
      panel.style.setProperty('--wash', vanish);
      panel.style.setProperty(
        '--copy',
        leaving
          ? 1 - smooth(fraction / 0.275)
          : smooth((l - (flying ? 0.46 : 0.37)) / (flying ? 0.41 : 0.53)),
      );
      panel.style.setProperty('--photo', join);
      panel.style.setProperty('--tape', smooth((l - 0.73) / 0.27));
      if (flying && l < 1) frame = panel.querySelector('.current .cover-paper').getBoundingClientRect();
    }
    // Use the same current layout for visibility and projection. After a rapid
    // viewport change an old intersection notification can describe a past layout.
    const stageRect = stage.getBoundingClientRect();
    const offscreen = stageRect.bottom <= 0 || stageRect.top >= window.innerHeight;
    const hidden = l > 0.999 || (offscreen && !detail) || !w || !h;
    host.style.visibility = hidden ? 'hidden' : 'visible';
    if (hidden) {
      sphereStir.live = wasLive = false;
      return;
    }
    const dx = stageRect.left - box.left,
      dy = stageRect.top - box.top;
    const open = m.goal === 1;
    if (wasGoal !== open) {
      m.velocity = 0;
      wasGoal = open;
      wasLive = false;
      if (!open) {
        m.index = ((((m.index + 3) % 6) + 6) % 6) - 3;
        m.spot = m.index;
      }
    }
    const live = !m.still && !detail;
    const tick = live ? dt * (open ? params.cardOrbit / 0.2 : params.restSpin / 0.09) : 0;
    if (live) {
      time += dt;
      phaseTime += tick;
    }
    const progress = m.reduced ? 1 : sat((now - m.epoch) / 915);
    const q = m.reduced ? m.goal : open ? smooth(progress * 1.11) : follow(m.phase, 0, 12, dt);
    const revealStep = q - m.phase;
    const fanning = abs(revealStep) > 0.00001;
    m.phase = q < 0.0001 ? 0 : q;
    const swing = sin(q * PI);
    if (!detail && pointer.active && pointer.over && !m.press && renderer && cam.view?.enabled)
      hover = m.pick(pointer.x, pointer.y);
    else if (!detail) hover = -1;
    grab.style.cursor = m.press?.did ? 'grabbing' : hover >= 0 || !open ? 'pointer' : 'grab';
    const dragging = !m.spin && m.press?.did && m.press.wasOpen;
    const desired = dragging ? m.press.start + m.drag : m.index,
      previousSpot = m.spot;
    const free = open && m.spin;
    freeBlend = free ? 1 : m.still ? 0 : follow(freeBlend, 0, 12, dt);
    let drifting = 0;
    if (free && !detail) {
      m.velocity = 0;
      if (m.still) stopSpin(free);
      else {
        // Keep the project easy to click. Only the cards wait under the pointer.
        const reading = hover >= 0 || caption.matches(':hover') || !!caption.querySelector(':focus-visible');
        const idle =
          reading || q < 1 || m.press ? 0 : freeRate(params.cardOrbit) * (params.spinDir < 0 ? -1 : 1);
        drifting = idle * dt;
        advanceSpin(free, dt, idle, !!m.press);
      }
      m.spot = free.position;
      const front = frontProject(free);
      if (m.index !== front) m.setIndex(front);
    } else if (m.still || !open) {
      m.spot = desired;
      m.velocity = 0;
    } else if (!detail) moveLocked(m, desired, dt, dragging);
    // The card stack can float and tilt independently of the globe's fixed axis.
    const tt = phaseTime,
      breath = m.reduced ? 0 : sin(tt * 1.21),
      bob = breath * 0.01 + sin(tt * 0.63) * 0.008;
    const x = cx,
      y = cy - d * q * (mobile ? 0.082 : 0.069);
    const X = dx + x,
      Y = dy + y;
    const pose = orbPose(d, q, vanish, mobile),
      D = pose.diameter;
    const lean = 0.174 + 0.041 * sin(tt * 0.73) + 0.055 * swing * m.dir;
    const tilt = 0.215 + 0.021 * q + 0.027 * cos(tt * 0.96) + 0.01 * sin(tt * 1.51);
    const narrow = mobile ? sat((1.94 - w / d) / 0.46) : 0;
    const widest = mobile ? mix(0.737, 0.568, narrow) * d : min(0.74 * d, w - cx - d * 0.173 - w * 0.022);
    const radius = mix(0.64 * d, widest, q);
    const path = ring(radius, d * mix(0.646, 0.633, q), tilt, lean);
    const drift = -0.29 + 0.257 * sin(tt * 0.79) + 0.045 * sin(tt * 1.41);
    const spread = 0.115 + 0.029 * sin(tt * 1.36);
    const rock = 0.104 * sin(tt * 0.81) + 0.032 * sin(tt * 1.48);
    m.sway = rock * (1 - freeBlend);
    const orbitPhase = m.sway * q + m.dir * swing * 0.171;
    // The globe and its wake share one continuous, unwrapped horizontal turn.
    // Card sway and layout changes never move the water.
    const angle = cardAngle(0, m.spot, q, drift, spread) + orbitPhase;
    const elapsed = m.press ? 0 : tick;
    const motion = (m.spot - previousSpot) * q;
    const travel = motion + m.dir * revealStep + (free ? 0 : freeRate(0.09) * elapsed);
    if (!detail && !m.reduced) spin += surfaceTurn(travel, elapsed, params.orbFollow, 1);
    const tracking = live && wasLive;
    sphereStir.x = stageRect.left + x;
    sphereStir.y = stageRect.top + y;
    sphereStir.radius = pose.radius;
    sphereStir.dx = tracking ? ((travel * PI) / 3) * sphereStir.radius : 0;
    sphereStir.dy = 0;
    sphereStir.turning = tracking && (fanning || abs(motion - drifting) > 0.00001);
    sphereStir.locked = open && !free && !fanning;
    sphereStir.lean = lean;
    sphereStir.live = wasLive = live;
    place(grab, x, y);
    place(
      label,
      cx + d * (mobile ? 0.165 : 0.263),
      cy - d * (mobile ? 0.4 : 0.38) + d * bob,
      'scale(' + (1 - q * 0.26) + ') rotate(' + 1.35 * breath + 'deg)',
    );
    label.style.opacity = 1 - smooth(q * 4);
    label.style.visibility = open && q > 0.43 ? 'hidden' : 'visible';
    lock.style.opacity = smooth((q - 0.52) * 2.2);
    lock.style.visibility = q > 0.52 ? 'visible' : 'hidden';
    place(caption, cx, capY + (1 - q) * 16);
    caption.style.opacity = smooth((q - 0.48) * 2);
    caption.style.visibility = !open && q < 0.32 ? 'hidden' : 'visible';
    if (renderer) {
      cam.setViewOffset(W, H, W / 2 - X, H / 2 - Y, W, H);
      cam.updateMatrixWorld();
      orb.setCellSize(pose.cell);
      orb.mesh.scale.setScalar(pose.radius);
      orb.mesh.rotation.set(0.22, spin, 0.12, 'XYZ');
      orb.mesh.material.uniforms.uFade.value = 1 - vanish;
      for (const obj of orb.group.children)
        if (obj !== orb.mesh && obj.material) obj.material.opacity = 1 - vanish;
      orb.mesh.visible = vanish < 0.999;
      orb.group.visible = vanish < 0.999;
      ink.draw(path, angle - drift * (1 - q), D, (1 - vanish) * (0.87 + 0.12 * q), tt, q);
      plane.setFromEuler(eu.set(tilt, 0, lean, 'ZXY'));
    } else {
      flat.shape.style.width = flat.shape.style.height = D + 'px';
      place(flat.shape, X, Y);
      flat.shape.style.opacity = 1 - vanish;
    }
    for (let i = 0; i < 6; i++) {
      const selected = flying && m.selected === i && !!frame;
      const peek = peekSide(i);
      const first = i === 0 || peek !== 0;
      const u = cardAngle(i, m.spot, q, drift, spread) + orbitPhase;
      const a = wrapRadians(u),
        z = cos(u),
        near = smooth((z - 0.51) / 0.49);
      const alpha = (first ? 1 : smooth((q - 0.04) / 0.42)) * (selected ? 1 - join : 1 - vanish);
      const sheet = renderer ? papers.sheets[i] : null;
      const change = selected ? flight : 0;
      const edgeTime = leaving && selected ? sat(flight) : l;
      const unroll = selected ? smooth((edgeTime - 0.155) / 0.483) : 0;
      path(u, goal);
      const hovered = hover === i && !m.press && live;
      const hv = sheet ? (sheet.hover = m.still ? 0 : follow(sheet.hover, hovered ? 1 : 0, 9, dt)) : 0;
      const stackW = d * (i === 0 ? 0.45 : 0.404);
      const cardW = d * mix(0.366 - 0.069 * narrow, 0.524 - 0.006 * narrow, near);
      const width = mix(stackW, cardW, q) * (1 + 0.046 * hv + 0.017 * sin(tt * 1.1 + i) * (1 - q));
      if (!renderer) {
        const img = flat.images[i];
        img.style.width = width + 'px';
        img.style.opacity = alpha;
        img.hidden = z < 0 || alpha < 0.05;
        img.style.zIndex = 1 + Math.round(z * 10) + (i === 0 && q < 0.5 ? 3 : 0);
        place(img, X + goal.x, Y - goal.y, 'rotate(' + (-10 + peek * 9 * (1 - q)) + 'deg)');
        continue;
      }
      const { paper, shadow } = sheet;
      paper.visible = alpha > 0.001;
      shadow.visible = paper.visible;
      sheet.hittable = !detail && alpha > 0.43 && (!m.goal || q > 0.5);
      orb.setShadow(i, goal, z > 0 ? alpha * 0.94 : 0);
      if (!paper.visible) continue;
      // Start with the tangent to the tilted ring. Turn the sides slightly toward the viewer for readability.
      const stackAngle = peek * (0.19 + 0.048 * sin(tt * 1.6)) + 0.027 * sin(tt * 0.91);
      const roll =
        mix(stackAngle, -lean * 0.77 * near, q) + 0.028 * sin(tt * 1.24 + i * 0.6) + 0.07 * swing * m.dir;
      const zoom = 1 - goal.z / focal;
      const tx = clamp((pointer.x - box.left - X - goal.x / zoom) / (width * 0.53));
      const ty = clamp((pointer.y - box.top - Y + goal.y / zoom) / (width * 0.39));
      const yaw =
        mix(a * 0.7, sin(a) * (0.376 + 0.117 * max(0, z)), q) +
        0.105 * tx * hv -
        0.046 * sin(tt * 0.89 + i * 0.34);
      const tip = 0.103 * ty * hv + 0.035 * sin(tt * 1.3 + 0.5 * i);
      orient.copy(plane).multiply(identity.setFromEuler(eu.set(tip, yaw, roll, 'YXZ')));
      paper.position.copy(goal);
      paper.quaternion.copy(orient);
      const lighting = 0.942 + 0.056 * max(0, z) - 0.3 * max(0, -z);
      const bend = mix(0.94, 0.759 + 0.146 * near, q) + 0.066 * breath + 0.036 * hv;
      let sheetWidth = width;
      if (selected) {
        if (!leaving && l < 0.46) {
          m.sourceX = (X + goal.x / zoom) / W;
          m.sourceY = (Y - goal.y / zoom) / H;
        }
        const ox = frame.left - box.left + frame.width / 2 - X,
          oy = Y - (frame.top - box.top + frame.height / 2);
        const peak = sin(PI * smooth(fraction * 1.9));
        const swell = sin(PI * smooth(fraction * 1.35));
        const zd = goal.z * (1 - unroll) + d * 0.37 * swell;
        const project = 1 - zd / focal;
        const start = 1 - goal.z / focal;
        paper.position.set(
          mix(goal.x / start, ox, change) * project,
          (mix(goal.y / start, oy, change) + peak * 0.103 * d) * project,
          zd,
        );
        sheetWidth = max((0.92 * width) / start, mix(width / start, frame.width, change)) * project;
        paper.quaternion.slerp(identity.identity(), unroll);
        if (peak) paper.rotateZ(0.084 * peak);
      }
      papers.curve(
        sheet,
        sheetWidth,
        bend * (1 - unroll),
        unroll,
        mix(lighting, 1, unroll),
        hv * (1 - unroll),
        selected ? smooth(edgeTime / 0.18) : 0,
      );
      const rank = selected
        ? 300
        : 20 + Math.round(mix(i === 0 ? 100 : peek ? 76 + peek : 36, 48 + 46 * z, q));
      paper.renderOrder = 2 * rank + 1;
      paper.material.depthTest = !selected;
      shadow.material.depthTest = !selected;
      paper.material.opacity = alpha;
      shadow.renderOrder = paper.renderOrder - 1;
      shadow.material.opacity = alpha * (0.29 + 0.085 * hv);
      shadow.position.copy(paper.position);
      shadow.position.y -= sheetWidth * 0.021;
      shadow.position.z -= 1;
      shadow.quaternion.copy(paper.quaternion);
      shadow.scale.set(1.36, 1.42, 1);
    }
    if (renderer) {
      orb.update(renderer, cam, time);
      renderer.render(scene, cam);
    }
  }
  draw(last);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', point);
    window.removeEventListener('blur', forget);
    document.documentElement.removeEventListener('pointerleave', forget);
    observer.disconnect();
    papers?.dispose();
    ink?.dispose();
    orb?.dispose();
    renderer?.dispose();
    flat?.shape.remove();
    flat?.images.forEach((img) => img.remove());
    sphereStir.live = false;
    sphereStir.paint = null;
  };
}
