import * as T from 'three';
import { byId, sphereOrder } from '../data/projects.js';
const PI = Math.PI,
  { cos, sin } = Math;
export const TAU = 2 * PI;
const rounded = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};
const W = 1120,
  H = 772,
  P = 27,
  IH = ((W - 2 * P) * 9) / 16;
function paperTexture(id) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  const img = new Image();
  img.src = byId[id].cover;
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    rounded(ctx, 2, 2, W - 4, H - 4, 38);
    ctx.fillStyle = '#fff8e9';
    ctx.fill();
    ctx.strokeStyle = '#c6b39d';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.save();
    rounded(ctx, P, P, W - P * 2, IH, 21);
    ctx.clip();
    if (img.naturalWidth) {
      const ratio = Math.max((W - 2 * P) / img.naturalWidth, IH / img.naturalHeight);
      ctx.drawImage(
        img,
        P + (W - 2 * P - img.naturalWidth * ratio) / 2,
        P,
        img.naturalWidth * ratio,
        img.naturalHeight * ratio,
      );
    }
    ctx.restore();
    const cy = (P + IH + H) / 2;
    ctx.font = '600 73px Fredoka, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#382c2a';
    ctx.fillText(byId[id].name, P + 9, cy - 2, W - 170);
    ctx.strokeStyle = '#bc5033';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(W - 96, cy);
    ctx.lineTo(W - 43, cy);
    ctx.moveTo(W - 66, cy - 23);
    ctx.lineTo(W - 43, cy);
    ctx.lineTo(W - 66, cy + 23);
    ctx.stroke();
    tex.needsUpdate = true;
  };
  draw();
  Promise.all([img.decode(), document.fonts.load('600 73px Fredoka')])
    .then(draw)
    .catch(draw);
  return tex;
}
function softEdge() {
  const c = document.createElement('canvas');
  c.width = 448;
  c.height = 320;
  const g = c.getContext('2d');
  g.shadowColor = '#381730';
  g.shadowBlur = 24;
  g.shadowOffsetY = 9;
  g.fillStyle = '#381730';
  rounded(g, 60, 43, 328, 226, 15);
  g.fill();
  return new T.CanvasTexture(c);
}
function mark(star) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.translate(32, 32);
  ctx.fillStyle = ctx.strokeStyle = '#fff';
  if (star) {
    ctx.lineWidth = 4.8;
    for (let i = 0; i < 6; i++) {
      ctx.rotate(PI / 6);
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(0, 30);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, TAU);
    ctx.fillStyle = '#fff4dcef';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 21.6, 0, TAU);
    ctx.fillStyle = '#592036';
    ctx.fill();
  }
  return new T.CanvasTexture(c);
}
export function makeInk(scene) {
  const dot = mark(false),
    star = mark(true);
  const layers = [false, true].flatMap((back) =>
    [false, true].map((big) => {
      const count = big ? 6 : 204,
        geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3));
      const mat = new T.PointsMaterial({
        size: 2.5,
        map: big ? star : dot,
        sizeAttenuation: false,
        color: big ? '#823551' : '#ffffff',
        depthWrite: false,
        transparent: true,
        alphaTest: 0.025,
      });
      const obj = new T.Points(geo, mat);
      obj.frustumCulled = false;
      obj.renderOrder = 0;
      scene.add(obj);
      return { obj, back, big, geo, mat, count };
    }),
  );
  const pos = new T.Vector3();
  return {
    draw(path, offset, diameter, strength, time, q, duringChange = false) {
      for (const { obj, geo, mat, count, back, big } of layers) {
        const revealed = q > 0.56;
        mat.size = big
          ? Math.min(26, Math.max(15, diameter * 0.046)) * (revealed ? 0.855 : 1)
          : Math.min(6.8, Math.max(4, diameter * 0.014));
        mat.opacity =
          (big ? 0.96 * Math.abs(cos(Math.PI * q)) : 1) * (back && !duringChange ? 0.56 : 1) * strength;
        obj.visible = mat.opacity > 0.01;
        const a = geo.attributes.position;
        let used = 0;
        for (let i = 0; i < count; i++) {
          if (big && !revealed && i >= 2) continue;
          const u = big
            ? revealed
              ? offset + PI / 6 + (i * PI) / 3
              : PI / 2 + i * PI + 0.015
            : (TAU * i) / count + offset + time * 0.042;
          if (duringChange && cos(u) < -0.07) continue;
          if (!big && (revealed ? Math.abs(cos((u - offset) * 3)) < 0.119 : Math.abs(cos(u - 0.015)) < 0.046))
            continue;
          path(u, pos);
          if (pos.z < 0 !== back) continue;
          a.setXYZ(used++, pos.x, pos.y, pos.z);
        }
        geo.setDrawRange(0, used);
        a.needsUpdate = true;
      }
    },
    dispose() {
      for (const x of layers) {
        x.geo.dispose();
        x.mat.dispose();
      }
      dot.dispose();
      star.dispose();
    },
  };
}
export function makePapers(scene) {
  const shadowTexture = softEdge();
  const sheets = sphereOrder.map((id, i) => {
    const data = paperTexture(id);
    const geo = new T.PlaneGeometry(1, 1, 34, 18);
    const base = Float32Array.from(geo.attributes.position.array);
    const shade = new Float32Array(base.length).fill(1);
    geo.setAttribute('color', new T.BufferAttribute(shade, 3));
    const paper = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        map: data,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexColors: true,
        alphaTest: 0.025,
        toneMapped: false,
      }),
    );
    // Fade the ink first. Slide the rounded bottom edge up under the photograph as the paper opens.
    const erase = { value: 0 },
      trim = { value: 0 };
    paper.material.onBeforeCompile = (shader) => {
      shader.uniforms.uErase = erase;
      shader.uniforms.uTrim = trim;
      shader.fragmentShader =
        'uniform float uErase;\nuniform float uTrim;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
       float bottom = vMapUv.y * (1.0-uTrim);
       float imageY = bottom + uTrim;
       vec4 colour = texture2D(map, vec2(vMapUv.x,imageY));
       float edge = min(vMapUv.x,1.0-vMapUv.x);
       float seam = mix(0.052,0.029,smoothstep(0.022,0.033,edge));
       vec4 rim = texture2D(map, vec2(vMapUv.x,min(bottom,seam)));
       float blank = uErase*(1.0-smoothstep(0.185,0.188,imageY));
       diffuseColor *= mix(colour,rim,blank);
     `,
        );
    };
    paper.frustumCulled = false;
    paper.userData.index = i;
    const shadow = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        toneMapped: false,
      }),
    );
    shadow.frustumCulled = false;
    scene.add(paper, shadow);
    return { id, i, paper, geo, base, shadow, data, erase, trim, hover: 0, hittable: false };
  });
  // Each thumbnail is a flexible sheet. A positive bend wraps both dimensions around a convex surface.
  function curve(sheet, width, bend, unroll, illum, gloss, erase) {
    const { geo, base } = sheet;
    const pos = geo.attributes.position,
      col = geo.attributes.color;
    sheet.erase.value = erase;
    sheet.trim.value = ((H - 2 * P - IH) * unroll) / H;
    const height = (width * (H - (H - 2 * P - IH) * unroll)) / W;
    const radius = width / Math.max(0.0001, bend),
      vRadius = radius * 1.16;
    for (let i = 0; i < pos.count; i++) {
      const u = base[i * 3],
        v = base[i * 3 + 1];
      const lon = (u * width) / radius,
        lat = (v * height) / vRadius,
        cc = cos(lat);
      const dx = radius * sin(lon) * cc,
        dy = vRadius * sin(lat),
        dz = radius * (cos(lon) - 1) * cc + vRadius * (cc - 1);
      pos.setXYZ(i, dx, dy, dz);
      const lighting =
        illum * (1 + (0.052 * v - 0.06 * u - 0.24 * u * u) * bend) + gloss * (1 - 4 * u * u) * 0.08;
      col.setXYZ(i, lighting, lighting, lighting);
    }
    pos.needsUpdate = col.needsUpdate = true;
    geo.computeBoundingSphere();
  }
  return {
    sheets,
    curve,
    dispose() {
      for (const s of sheets) {
        s.data.dispose();
        s.paper.material.dispose();
        s.shadow.material.dispose();
        s.geo.dispose();
      }
      shadowTexture.dispose();
    },
  };
}
