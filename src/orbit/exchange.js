import * as T from 'three';
import { springStep, ring, sat, smooth, mix } from './path.mjs';
import { sphereStir } from '../stir.js';
const { sin, cos, PI, abs, max, min } = Math;
const set = (el, v, x) => el.style.setProperty('--' + v, x);
const move = (el, x, y, scale = 1, turn = 0) =>
  (el.style.transform =
    'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + turn + 'deg) scale(' + scale + ')');
const anchor = new T.Vector3(),
  p0 = new T.Vector3(),
  p1 = new T.Vector3();

// If the reader is down in a gallery, bring the sheet back without racing past paragraphs.
export function gather(m, now) {
  const g = m.gather;
  if (!g) return;
  const t = sat((now - g.begin) / (g.amount < 105 ? 185 : 345)),
    el = g.page;
  if (g.amount < 105) {
    el.scrollTop = g.amount * (1 - smooth(t));
  } else {
    const u = smooth(t / 0.425),
      v = smooth((t - 0.425) / 0.575);
    if (t >= 0.425) el.scrollTop = 0;
    el.style.opacity = 1 - u + v;
    if (t < 0.425) move(el, 0, -26 * u, 1 - 0.028 * u);
    else move(el, 0, 38 * (1 - v), 0.92 + 0.08 * v);
  }
  if (t >= 1) {
    el.scrollTop = 0;
    el.style.transform = el.style.opacity = '';
    m.gather = null;
    g.run();
  }
}

export function paintCase(m, t = 1, focus = 1) {
  const change = m.change;
  if (m.selected < 0 || focus <= 0) {
    sphereStir.paint = null;
    return;
  }
  sphereStir.paint = {
    from: m.theme[change?.a ?? m.selected],
    to: m.theme[m.selected],
    focus,
    t,
    mode: 1,
    dir: change?.dir ?? 1,
    x: m.sourceX ?? 0.65,
    y: m.sourceY ?? 0.53,
  };
}

// Use the same sheets as the home scene. Their edges curl as they round the far side.
// The point at angle zero is the exact centre of the DOM cover, in projection.
function exchangeCovers(c, frame, t, phase, env) {
  const { W, H, renderer, scene, cam, orb, ink, papers, box } = env;
  const width = frame.width;
  const fx = frame.left - box.left + width * 0.5,
    fy = frame.top - box.top + frame.height * 0.5;
  const envelope = sin(PI * sat(phase));
  const bend = sin(PI * smooth(t / 0.87));
  const rx = min(width * 1.22, W * (W < 650 ? 0.523 : 0.48));
  const rz = width * 0.686;
  const ringPath = ring(rx, rz, 0.3, 0.115);
  ringPath(0, anchor);
  const arc = (a, out) => {
    ringPath(a, out);
    return out.sub(anchor);
  };
  const angle = 1.46;
  const Y = fy + width * 0.051 * bend;
  cam.setViewOffset(W, H, W * 0.5 - fx, H * 0.5 - Y, W, H);
  cam.updateMatrixWorld();
  orb.group.visible = orb.mesh.visible = true;
  orb.mesh.material.depthWrite = false;
  orb.mesh.material.uniforms.uFade.value = 0.115 * envelope;
  orb.setCellSize(W <= 820 ? 10 : 13);
  orb.mesh.scale.setScalar(width * 0.535);
  orb.mesh.position.set(0, width * 0.013, -width * 0.27);
  orb.mesh.rotation.set(0.26, 0.69 - phase * c.dir * 1.12, 0.13, 'ZXY');
  for (const obj of orb.group.children) if (obj !== orb.mesh && obj.material) obj.material.opacity = 0;
  for (const item of papers.sheets) {
    item.paper.visible = item.shadow.visible = false;
    orb.setShadow(item.i, p0, 0);
  }
  ink.draw(arc, -phase * c.dir * angle, min(548, width), envelope * 0.855, 0, 1, true);
  for (const next of [false, true]) {
    const s = papers.sheets[next ? c.b : c.a];
    const { paper, shadow } = s;
    const u = angle * c.dir * ((next ? 1 : 0) - phase);
    const away = abs(sin(u));
    const opacity = next ? smooth((phase - 0.085) / 0.42) : 1 - smooth((phase - 0.48) / 0.42);
    if (opacity < 0.001) continue;
    const opening = 1 - smooth((t - 0.6) / 0.2);
    const curve = away * (next ? opening : 1);
    const scale = 1 - 0.49 * curve * curve;
    const size = scale * width;
    const pt = arc(u, next ? p1 : p0);
    paper.position.copy(pt);
    paper.position.z += width * 0.07 * bend;
    paper.rotation.set(0.25 * curve, u * 0.483, -0.105 * sin(u) + 0.055 * bend, 'YXZ');
    papers.curve(s, size, 1.04 * curve, 1, 1 - 0.17 * curve, 0, 1);
    const rank = abs(u) < angle * 0.5 ? 82 : 62;
    paper.renderOrder = rank + 1;
    shadow.renderOrder = rank;
    paper.visible = shadow.visible = true;
    paper.material.depthTest = shadow.material.depthTest = false;
    paper.material.opacity = opacity;
    shadow.material.opacity = 0.3 * opacity;
    shadow.position.copy(paper.position);
    shadow.position.y -= size * 0.026;
    shadow.position.z -= 1;
    shadow.quaternion.copy(paper.quaternion);
    shadow.scale.set(1.36, 1.42, 1);
  }
  orb.update(renderer, cam, phase);
  renderer.render(scene, cam);
}

export function exchange(m, now, panel, host, env) {
  const c = m.change;
  if (!c?.stamp || !panel) return;
  const left = panel.querySelector('.previous'),
    right = panel.querySelector('.current');
  if (!left || !right) return;
  const t = c.duration ? sat((now - c.stamp) / c.duration) : 1;
  const p = springStep(t),
    dir = c.dir;
  const arc = !!env.renderer && !m.reduced;
  const frame = right.querySelector('.cover-paper');
  const a1 = 1 - smooth((p - 0.42) / 0.45),
    a2 = smooth((p - 0.105) / 0.45);
  sphereStir.live = false;
  host.style.visibility = arc ? 'visible' : 'hidden';
  set(panel, 'wash', 1);
  set(panel, 'copy', 1);
  paintCase(m, smooth((t - 0.025) / 0.801));
  if (arc) {
    set(panel, 'photo', 0);
    const shot = frame.getBoundingClientRect();
    set(panel, 'tape', 1 - smooth(t / 0.16) + smooth((t - 0.76) / 0.24));
    exchangeCovers(c, shot, t, p, env);
    for (const [el, arriving] of [
      [left, false],
      [right, true],
    ]) {
      const visible = arriving ? smooth((t - 0.42) / 0.4) : 1 - smooth(t / 0.325);
      set(el, 'words', visible);
      set(el, 'captionX', dir * (arriving ? 1 : -1) * (1 - visible) * 20 + 'px');
      set(el, 'captionY', (arriving ? 23 : -18) * (1 - visible) + 'px');
      el.style.opacity = arriving ? a2 : a1;
    }
  } else {
    const stride = min(env.W * 1.01, max(frame.offsetWidth * 1.56, env.W * 0.655));
    const lift = sin(PI * sat(p));
    set(panel, 'photo', 1);
    set(panel, 'tape', 1);
    move(left, -dir * stride * p, -9 * lift, 1 - 0.087 * lift, -dir * 1.9 * lift);
    move(right, dir * stride * (1 - p), 8 * lift, 1 - 0.045 * lift, dir * 1.65 * lift);
    left.style.opacity = 1 - smooth((p - 0.32) / 0.42);
    right.style.opacity = smooth((p - 0.14) / 0.49);
  }
  if (t >= 1) {
    set(panel, 'photo', 1);
    set(panel, 'tape', 1);
    left.style.opacity = 0;
    right.style.opacity = 1;
    right.style.transform = '';
    right.style.removeProperty('--captionX');
    right.style.removeProperty('--captionY');
    right.style.removeProperty('--words');
    host.style.visibility = 'hidden';
    if (env.orb) {
      env.orb.mesh.position.set(0, 0, 0);
      env.orb.mesh.material.depthWrite = true;
    }
    m.spot = m.index;
    m.finishChange();
  }
}
