// Builds the whole world once: sky, ground, dead town, treehouse, sign, the three deleted houses.
import * as THREE from 'three';
import {box, boxGeo, edgeMat, canvasTex, rng, makeAvatar, makeStatus, INK, FONT, HAND} from './kit.js';

export const GY = 0.14; // top of the grass around the treehouse
export const ROOF_Y = 9.0; // top of the roof slab

const WOOD = ['#b98552', '#a8743f', '#c4925e', '#9d6a3a'];
const TOY = ['#e8483f', '#3d7fe0', '#ffc233', '#4fbf5a', '#ff8a2a', '#9a5fe0', '#f2f2f2', '#33c4c9'];

function wood(ctx, w, h, base, seed) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  const q = rng(seed);
  for (let i = 0; i < 24; i++) {
    ctx.strokeStyle = `rgba(70,45,25,${0.08 + q() * 0.14})`; ctx.lineWidth = 2 + q() * 4;
    const yy = q() * h; ctx.beginPath(); ctx.moveTo(0, yy); ctx.bezierCurveTo(w * 0.3, yy + q() * 26 - 13, w * 0.7, yy + q() * 26 - 13, w, yy + q() * 18 - 9); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(70,45,25,0.5)'; ctx.lineWidth = Math.max(8, h * 0.022); ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - 2 * ctx.lineWidth, h - 2 * ctx.lineWidth);
}
function paintPlane(pw, ph, cw, ch, draw, x, y, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshLambertMaterial({map: canvasTex(cw, ch, draw)}));
  m.position.set(x, y, z); m.receiveShadow = true;
  return m;
}

export function buildWorld() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#a9adb3', 18, 80);
  const W = {scene};

  // ---- sky dome (gradient) ----
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {top: {value: new THREE.Color('#6f7c8c')}, bot: {value: new THREE.Color('#b9bcc0')}},
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 bot;
      void main(){ float h = clamp(normalize(vP).y * 1.6 + 0.12, 0.0, 1.0); h = h*h*(3.0-2.0*h);
      gl_FragColor = vec4(mix(bot, top, h), 1.0);
      #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(380, 24, 16), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);
  W.sky = sky; W.skyMat = skyMat;

  // clouds
  const cloudMat = new THREE.MeshBasicMaterial({color: '#ffffff', fog: false, transparent: true, opacity: 0.9});
  const clouds = new THREE.Group();
  const cr = rng(11);
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    const n = 2 + Math.floor(cr() * 3);
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(boxGeo(10 + cr() * 10, 3 + cr() * 2, 6 + cr() * 5), cloudMat);
      m.position.set((j - n / 2) * 7 + cr() * 3, cr() * 2.5, cr() * 4);
      g.add(m);
    }
    g.position.set(-160 + cr() * 320, 34 + cr() * 26, -60 - cr() * 140);
    clouds.add(g);
  }
  scene.add(clouds);
  W.clouds = clouds; W.cloudMat = cloudMat;

  // ---- lights ----
  const hemi = new THREE.HemisphereLight('#c9d3e0', '#6b6660', 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d8', 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -24; sc.right = 24; sc.top = 26; sc.bottom = -22; sc.near = 1; sc.far = 110;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target);
  W.hemi = hemi; W.sun = sun;

  // ---- ground (studded baseplate) ----
  const studTex = canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = 64 + i * 128, y = 64 + j * 128;
      ctx.fillStyle = 'rgba(0,0,0,0.13)';
      ctx.beginPath(); ctx.arc(x + 3, y + 4, 36, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, 36, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 3; ctx.stroke();
    }
  });
  studTex.wrapS = studTex.wrapT = THREE.RepeatWrapping;
  studTex.repeat.set(350, 350);
  const groundMat = new THREE.MeshLambertMaterial({color: '#8b877f', map: studTex});
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  scene.add(ground);
  W.groundMat = groundMat;

  buildDeadTown(W);
  buildTreehouse(W);
  buildHouses(W);
  buildFx(W);

  // ---- actors ----
  W.sam = makeAvatar({name: 'Guest_4471', skin: '#f2c9a0', shirt: '#22b8a6', pants: '#34405e', hair: '#6b4226', accent: '#ffffff', stripe: true, style: 'sam', bubbleW: 1.9});
  W.leo = makeAvatar({name: 'Leo', skin: '#e9b98c', shirt: '#e0483c', pants: '#2c3552', hair: '#4e2f1c', accent: '#ffffff', backpack: '#ffc233', cap: '#2f5fd0', style: 'leo', bubbleW: 2.25});
  W.kidSam = makeAvatar({skin: '#f2c9a0', shirt: '#22b8a6', pants: '#34405e', hair: '#6b4226', accent: '#ffffff', stripe: true, style: 'sam', scale: 0.72});
  W.kidLeo = makeAvatar({skin: '#e9b98c', shirt: '#e0483c', pants: '#2c3552', hair: '#4e2f1c', accent: '#ffffff', backpack: '#ffc233', cap: '#2f5fd0', style: 'leo', scale: 0.92});
  for (const a of [W.sam, W.leo, W.kidSam, W.kidLeo]) scene.add(a.root);
  return W;
}

// ------------------------------------------------------------------
function buildDeadTown(W) {
  const r = rng(7);
  const cells = [];
  const DULL = ['#9a958c', '#8f8a84', '#a39d92', '#857f7a', '#948c80', '#7d7873'];
  const FADED = ['#9c6f68', '#6f7f94', '#8f8a5c', '#7b8f78'];
  const ruin = (cx, cz, w, d, h, tint) => {
    const hx = Math.floor(w / 2), hz = Math.floor(d / 2);
    const colH = {};
    for (let x = -hx; x <= hx; x++) for (let z = -hz; z <= hz; z++) {
      if (Math.abs(x) !== hx && Math.abs(z) !== hz) continue;
      // jagged broken tops, with one collapsed corner
      const corner = Math.max(0, 1 - Math.hypot(x - hx, z - hz) / (w * 0.6));
      let ch = Math.round(h * (0.35 + r() * 0.75) * (1 - corner * 0.95));
      if (r() < 0.12) ch = 0;
      colH[x + '_' + z] = ch;
      for (let y = 0; y < ch; y++) {
        if (y > 0 && y < ch - 1 && r() < 0.1) continue; // holes
        const c = r() < 0.3 ? tint : DULL[Math.floor(r() * DULL.length)];
        cells.push({p: [cx + x, y + 0.5, cz + z], rot: [0, 0, 0], c});
      }
    }
    // floor slabs
    for (let x = -hx + 1; x < hx; x++) for (let z = -hz + 1; z < hz; z++) {
      if (r() < 0.55) cells.push({p: [cx + x, 0.06, cz + z], rot: [0, 0, 0], c: DULL[Math.floor(r() * DULL.length)], s: [1, 0.12, 1]});
    }
    // rubble
    const n = 10 + Math.floor(r() * 10);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, rad = w * 0.4 + r() * w * 0.55;
      const s = 0.5 + r() * 0.5;
      cells.push({p: [cx + Math.cos(a) * rad, s * 0.42, cz + Math.sin(a) * rad * 0.8], rot: [r() * 0.5, r() * 3, r() * 0.5], c: r() < 0.3 ? tint : DULL[Math.floor(r() * DULL.length)], s: [s, s, s]});
    }
  };
  // front row along the street, a second row behind, far silhouettes
  const xs = [-66, -56.5, -47.5, -38, -28.5, -19];
  xs.forEach((x, i) => ruin(x, -2.5 - (i % 2) * 1.5, 7, 5 + (i % 2) * 2, 4 + (i % 3), FADED[i % FADED.length]));
  [-71, -60, -50.5, -41.5, -32, -22].forEach((x, i) => ruin(x, -14 - (i % 2) * 2, 7, 7, 5 + (i % 3), FADED[(i + 2) % FADED.length]));
  [-76, -63, -52, -40, -29, -16].forEach((x, i) => ruin(x, -27 - (i % 2) * 3, 9, 7, 6 + (i % 2) * 2, FADED[(i + 1) % FADED.length]));
  [-72, -61, -51, -40.5, -30].forEach((x, i) => ruin(x, 19 + (i % 2) * 2, 7, 7, 4 + (i % 3), FADED[(i + 3) % FADED.length]));
  // low rubble on the near side of the street
  for (let i = 0; i < 26; i++) {
    const s = 0.4 + r() * 0.5;
    cells.push({p: [-64 + r() * 44, s * 0.42, 9.4 + r() * 2.2], rot: [r() * 0.6, r() * 3, r() * 0.6], c: DULL[Math.floor(r() * DULL.length)], s: [s, s, s]});
  }
  const im = new THREE.InstancedMesh(boxGeo(1, 1, 1), edgeMat('#ffffff'), cells.length);
  const o = new THREE.Object3D(); const col = new THREE.Color();
  cells.forEach((c, i) => {
    o.position.set(c.p[0], c.p[1], c.p[2]); o.rotation.set(c.rot[0], c.rot[1], c.rot[2]);
    const s = c.s || [1, 1, 1]; o.scale.set(s[0], s[1], s[2]); o.updateMatrix();
    im.setMatrixAt(i, o.matrix); im.setColorAt(i, col.set(c.c));
  });
  im.castShadow = true; im.receiveShadow = true;
  W.scene.add(im);

  // dead trees and bent lamp posts
  const g = new THREE.Group(); W.scene.add(g);
  const deadTree = (x, z, h) => {
    box(g, 0.8, h, 0.8, '#5e5148', x, h / 2, z);
    box(g, 2.4, 0.45, 0.45, '#5e5148', x + 1.0, h * 0.72, z, {rot: [0, 0, 0.45]});
    box(g, 1.8, 0.4, 0.4, '#5e5148', x - 0.9, h * 0.86, z, {rot: [0, 0, -0.6]});
    box(g, 0.4, 1.3, 0.4, '#5e5148', x + 0.1, h + 0.5, z, {rot: [0, 0, 0.2]});
  };
  deadTree(-61.5, 2.2, 5); deadTree(-43, 1.6, 6); deadTree(-33.5, -8.5, 7); deadTree(-52, -9, 5.5); deadTree(-24, 1.5, 5);
  const lamp = (x, z, tilt) => {
    const l = new THREE.Group(); l.position.set(x, 0, z); l.rotation.z = tilt; g.add(l);
    box(l, 0.28, 4.4, 0.28, '#55565c', 0, 2.2, 0);
    box(l, 1.2, 0.2, 0.28, '#55565c', 0.5, 4.3, 0);
    box(l, 0.5, 0.36, 0.5, '#77797f', 0.95, 4.1, 0);
  };
  lamp(-56.5, 3.2, 0.16); lamp(-38.5, 3.0, -0.22);
  // loose blocks that drop off the ruins
  W.fall = [];
  for (let i = 0; i < 5; i++) W.fall.push(box(W.scene, 1, 1, 1, DULL[i % DULL.length], 0, -50, 0));
  // town gate with the old "players online" board
  const arch = new THREE.Group(); arch.position.set(-58, 0, 6.5); g.add(arch);
  box(arch, 0.8, 8.6, 0.8, '#5e5148', 0, 4.3, -6.4); box(arch, 0.8, 8.6, 0.8, '#5e5148', 0, 4.3, 6.4);
  box(arch, 0.7, 0.8, 14.2, '#6a5a4e', 0, 8.4, 0);
  const face = new THREE.Group(); face.rotation.y = -Math.PI / 2; arch.add(face);
  const tb = new THREE.Group(); tb.position.set(0.2, 7.2, 0.5); tb.rotation.z = -0.06; face.add(tb);
  box(tb, 8.6, 1.5, 0.2, '#86705c', 0, 0, 0);
  tb.add(paintPlane(8.4, 1.4, 1680, 280, (ctx, w, h) => {
    wood(ctx, w, h, '#86705c', 31);
    ctx.font = `400 210px ${HAND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(245,238,220,0.62)'; ctx.fillText('build together', w / 2, h / 2 + 8);
  }, 0, 0, 0.11));
  box(face, 0.08, 1.3, 0.08, '#3d3a40', -1.3, 6.0, 0.5, {cast: false}); box(face, 0.08, 1.3, 0.08, '#3d3a40', 1.3, 6.0, 0.5, {cast: false});
  const cb = new THREE.Group(); cb.position.set(0, 4.5, 0.5); cb.rotation.z = 0.035; face.add(cb);
  box(cb, 3.5, 2.2, 0.2, '#9a8168', 0, 0, 0);
  cb.add(paintPlane(3.4, 2.1, 1020, 630, (ctx, w, h) => {
    wood(ctx, w, h, '#9a8168', 8);
    ctx.font = `400 150px ${HAND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(53,31,34,0.85)';
    ctx.strokeText('players online', w / 2, 118); ctx.fillStyle = '#fff6e0'; ctx.fillText('players online', w / 2, 118);
  }, 0, 0, 0.11));
  const flip = new THREE.Group(); flip.position.set(0, -0.32, 0.2); cb.add(flip);
  box(flip, 1.25, 1.18, 0.06, '#2b2a30', 0, 0, 0, {cast: false});
  const numTex = (txt, col, glow) => canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#2b2a30'; ctx.fillRect(0, 0, 256, 256);
    if (glow) { const gr = ctx.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, 'rgba(90,255,140,0.55)'); gr.addColorStop(1, 'rgba(90,255,140,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, 256, 256); }
    ctx.font = '700 215px Fredoka'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(txt, 128, 138);
  });
  const p0 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.13), new THREE.MeshLambertMaterial({map: numTex('0', '#b9b2a6', false)})); p0.position.z = 0.035; flip.add(p0);
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.13), new THREE.MeshBasicMaterial({map: numTex('1', '#7dff9c', true), fog: false})); p1.position.z = -0.035; p1.rotation.x = Math.PI; flip.add(p1);
  W.flip = flip;
  // a board somebody left behind
  const bye = new THREE.Group(); bye.position.set(-39.8, 0, 1.3); bye.rotation.set(-0.16, 0.06, -0.05); g.add(bye);
  box(bye, 3.5, 1.3, 0.14, '#8d775f', 0, 1.0, 0);
  bye.add(paintPlane(3.4, 1.2, 1020, 360, (ctx, w, h) => {
    wood(ctx, w, h, '#8d775f', 77);
    ctx.font = `400 150px ${HAND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(250,244,228,0.8)';
    ctx.save(); ctx.translate(w / 2, h / 2 + 6); ctx.rotate(-0.02); ctx.fillText('see you tomorrow!', 0, 0); ctx.restore();
  }, 0, 1.0, 0.075));
  // spawn pad
  const pad = new THREE.Group(); pad.position.set(-48, 0, 6); g.add(pad);
  box(pad, 3.4, 0.12, 3.4, '#6e7076', 0, 0.06, 0);
  box(pad, 2.6, 0.14, 2.6, '#8d9097', 0, 0.07, 0);
  const padTex = canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#8d9097'; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = `700 56px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SPAWN', 128, 132);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 8; ctx.strokeRect(22, 22, 212, 212);
  });
  const padTop = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), new THREE.MeshLambertMaterial({map: padTex}));
  padTop.rotation.x = -Math.PI / 2; padTop.position.y = 0.145; padTop.receiveShadow = true; pad.add(padTop);
}

// ------------------------------------------------------------------
function buildTreehouse(W) {
  const g = new THREE.Group(); W.scene.add(g);
  const r = rng(21);
  // grass (stepped slabs so the edge reads blocky)
  const GR = ['#63b84f', '#58ad47', '#6cc257'];
  box(g, 44, GY, 34, GR[0], 0, GY / 2, 4, {cast: false});
  box(g, 30, GY, 12, GR[1], -3, GY / 2 - 0.001, 24, {cast: false});
  box(g, 20, GY, 12, GR[1], 6, GY / 2 - 0.001, -16, {cast: false});
  box(g, 10, GY, 16, GR[2], -26, GY / 2 - 0.002, 6, {cast: false});
  box(g, 10, GY, 20, GR[2], 26, GY / 2 - 0.002, 2, {cast: false});
  for (let i = 0; i < 46; i++) {
    const x = -20 + r() * 40, z = -8 + r() * 26;
    if (Math.abs(x) < 4.5 && z < 6) continue;
    if (Math.abs(x - 3.5) < 3.2 && z > 4 && z < 14) continue;
    const k = r();
    if (k < 0.5) box(g, 0.3, 0.3 + r() * 0.2, 0.3, GR[Math.floor(r() * 3)], x, GY + 0.15, z, {cast: false});
    else {
      box(g, 0.1, 0.5, 0.1, '#3f8f3a', x, GY + 0.25, z, {cast: false});
      box(g, 0.34, 0.26, 0.34, ['#ffd23f', '#ff7aa8', '#ffffff', '#ff8a2a'][Math.floor(r() * 4)], x, GY + 0.6, z);
    }
  }
  // trunk
  const BARK = ['#7a5235', '#6f4a30', '#84593a'];
  let y = 0;
  [[3.2, 1.2], [2.6, 3], [2.4, 3.2], [2.3, 3], [2.1, 3], [1.9, 2.4]].forEach(([w, h], i) => {
    box(g, w, h, w, BARK[i % 3], (i % 2) * 0.12 - 0.06, y + h / 2, -4.4 + ((i + 1) % 2) * 0.1);
    y += h;
  });
  box(g, 1.2, 0.8, 1.6, BARK[1], 1.9, 0.4, -3.6); box(g, 1.4, 0.7, 1.2, BARK[2], -1.8, 0.35, -4.9);
  // branches + supports
  box(g, 0.8, 0.8, 6.6, BARK[0], -2.2, 5.25, -1.0); box(g, 0.8, 0.8, 6.6, BARK[0], 2.2, 5.25, -1.0);
  box(g, 0.6, 5.4, 0.6, BARK[1], -2.6, 3.4, 1.6, {rot: [0.72, 0, 0]}); box(g, 0.6, 5.4, 0.6, BARK[1], 2.6, 3.4, 1.6, {rot: [0.72, 0, 0]});
  box(g, 7.5, 0.7, 0.7, BARK[2], -4.6, 8.3, -4.5, {rot: [0, 0, -0.1]}); // swing branch
  // swing
  box(g, 0.08, 6.6, 0.08, '#d9c9a0', -6.9, 5.0, -4.5, {cast: false}); box(g, 0.08, 6.6, 0.08, '#d9c9a0', -5.7, 5.0, -4.5, {cast: false});
  box(g, 1.6, 0.14, 0.6, '#e8483f', -6.3, 1.7, -4.5);
  // platform planks (top at y = 6)
  for (let i = 0; i < 7; i++) box(g, 1, 0.36, 7.4, WOOD[i % 4], -3 + i, 5.82, 0.3);
  box(g, 7.2, 0.3, 0.3, WOOD[3], 0, 5.55, 3.85); box(g, 7.2, 0.3, 0.3, WOOD[3], 0, 5.55, -3.2);
  // porch rail (gap at the ladder, x 2..3.2)
  for (const x of [-3.35, -1.7, 0, 1.7]) box(g, 0.22, 1.0, 0.22, WOOD[1], x, 6.5, 3.85);
  box(g, 5.3, 0.18, 0.2, WOOD[0], -0.8, 7.0, 3.85);
  box(g, 0.22, 1.0, 0.22, WOOD[1], 3.38, 6.5, 3.85);
  // ladder ground -> porch
  const lad = (x, z, y0, y1, c = WOOD[1], par = g) => {
    const h = y1 - y0;
    box(par, 0.14, h, 0.14, c, x - 0.46, y0 + h / 2, z); box(par, 0.14, h, 0.14, c, x + 0.46, y0 + h / 2, z);
    for (let yy = y0 + 0.45; yy < y1 - 0.1; yy += 0.55) box(par, 0.9, 0.12, 0.12, WOOD[2], x, yy, z);
  };
  lad(2.6, 4.12, GY, 6.7);
  // cabin walls, block by block so the flashback can build them
  const walls = [];
  for (let L = 0; L < 4; L++) {
    const ring = [];
    for (let x = -2; x <= 2; x++) ring.push([x, 2]);
    for (let z = 1; z >= -2; z--) ring.push([2, z]);
    for (let x = 1; x >= -2; x--) ring.push([x, -2]);
    for (let z = -1; z <= 1; z++) ring.push([-2, z]);
    for (const [x, z] of ring) {
      if (z === 2 && x === 0 && L < 3) continue; // door
      if (z === 2 && x === -1 && (L === 1 || L === 2)) continue; // window
      if (x === 2 && z === 0 && (L === 1 || L === 2)) continue; // side window
      const m = box(g, 1, 0.65, 1, WOOD[(x + z + L + 8) % 4], x, 6 + 0.65 * (L + 0.5), z);
      walls.push(m);
    }
  }
  W.walls = walls;
  // warm interior
  const glow = new THREE.MeshBasicMaterial({color: '#ffcf70'});
  const inner = new THREE.Mesh(boxGeo(3.6, 2.4, 3.6), glow); inner.position.set(0, 7.25, 0); g.add(inner);
  W.inner = inner;
  // window frame + door frame
  // roof slab (top at 9.0)
  const roof = new THREE.Group(); g.add(roof);
  for (let i = 0; i < 6; i++) box(roof, 1, 0.4, 6, i % 2 ? '#a8423a' : '#b84a40', -2.5 + i, 8.8, 0);
  lad(-1.5, 2.62, 6, 9.2, WOOD[3], roof);
  roof.add(paintPlane(0.86, 0.66, 430, 330, (ctx, w, h) => {
    ctx.fillStyle = '#fbf6e6'; ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round'; ctx.lineWidth = 9;
    const man = (x, s, col) => { ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(x, 150 - 60 * s, 26 * s, 0, 7); ctx.moveTo(x, 150 - 34 * s); ctx.lineTo(x, 150 + 50 * s); ctx.moveTo(x - 36 * s, 150); ctx.lineTo(x + 36 * s, 150); ctx.moveTo(x, 150 + 50 * s); ctx.lineTo(x - 26 * s, 150 + 110 * s); ctx.moveTo(x, 150 + 50 * s); ctx.lineTo(x + 26 * s, 150 + 110 * s); ctx.stroke(); };
    man(120, 1.0, '#e8483f'); man(215, 0.72, '#22b8a6');
    ctx.strokeStyle = '#3f9d46'; ctx.beginPath(); ctx.arc(340, 110, 55, 0, 7); ctx.stroke(); ctx.strokeStyle = '#7a5235'; ctx.beginPath(); ctx.moveTo(340, 165); ctx.lineTo(340, 290); ctx.stroke();
    ctx.strokeStyle = '#ffc233'; ctx.beginPath(); ctx.moveTo(30, 300); ctx.lineTo(400, 300); ctx.stroke();
  }, 1.0, 7.25, 2.515));
  W.roof = roof;
  // parapet: 20 cells x 2 layers, placed one block at a time over the years
  const per = [];
  for (let x = -2.5; x <= 2.5; x++) per.push([x, -2.5]);
  for (let z = -1.5; z <= 2.5; z++) per.push([2.5, z]);
  for (let x = 1.5; x >= -2.5; x--) per.push([x, 2.5]);
  for (let z = 1.5; z >= -1.5; z--) per.push([-2.5, z]);
  const A = [-2.5, -0.5], B = [1.5, 2.5];
  const same = (p, q) => p[0] === q[0] && p[1] === q[1];
  const order = [];
  per.forEach((p) => order.push([p[0], 0, p[1]]));
  per.filter((p) => !same(p, A) && !same(p, B)).forEach((p) => order.push([p[0], 1, p[1]]));
  order.push([A[0], 1, A[1]]); order.push([B[0], 1, B[1]]);
  const tr = rng(5);
  W.ring = order.map(([x, L, z], i) => {
    let c = TOY[Math.floor(tr() * TOY.length)];
    if (i === 38) c = '#3d7fe0';
    if (i === 39) c = '#ffc233';
    const m = box(g, 1, 0.45, 1, c, x, ROOF_Y + 0.225 + L * 0.45, z, {unique: i >= 38});
    m.userData.home = m.position.clone();
    return m;
  });
  // canopy
  const LEAF = ['#3f9d46', '#48ab4d', '#37913f', '#55b857'];
  W.leafMats = LEAF.map((c) => edgeMat(c)); W.leafBase = LEAF;
  W.grassMats = GR.map((c) => edgeMat(c)); W.grassBase = GR;
  const leaf = (x, yy, z, s) => box(g, s, s * 0.8, s, LEAF[Math.floor(r() * 4)], x, yy, z);
  // drifting leaves
  W.motes = [];
  for (let i = 0; i < 26; i++) { const m = box(W.scene, 0.2, 0.06, 0.2, LEAF[i % 4], 0, -50, 0, {cast: false}); m.userData.s = [r(), r(), r(), r()]; W.motes.push(m); }
  leaf(0, 16.2, -4.6, 6.4); leaf(-3.4, 14.6, -5.2, 4.6); leaf(3.6, 14.9, -5.0, 4.8); leaf(0.4, 14.2, -2.4, 4.0);
  leaf(-1.2, 18.6, -4.8, 4.2); leaf(2.4, 17.9, -5.6, 3.6); leaf(-5.6, 12.4, -5.4, 3.4); leaf(5.9, 12.6, -5.6, 3.6);
  leaf(-7.6, 9.6, -4.6, 2.6); leaf(7.2, 10.6, -6.4, 2.6); leaf(0, 13.2, -7.4, 4.4); leaf(-3.6, 17.2, -3.2, 2.8);
  // lantern by the door
  box(roof, 0.1, 0.5, 0.1, '#3a2f36', 1.1, 8.25, 2.75, {cast: false});
  const lan = new THREE.Mesh(boxGeo(0.34, 0.4, 0.34), new THREE.MeshBasicMaterial({color: '#ffe08a'}));
  lan.position.set(1.1, 7.85, 2.75); roof.add(lan);
  // the sign
  const sign = new THREE.Group(); sign.position.set(4.9, GY, 5.2); sign.rotation.y = -0.1; g.add(sign);
  box(sign, 0.22, 1.5, 0.22, WOOD[3], -0.55, 0.75, -0.02); box(sign, 0.22, 1.5, 0.22, WOOD[3], 0.55, 0.75, -0.02);
  box(sign, 2.1, 1.3, 0.16, WOOD[0], 0, 1.75, 0);
  const st = canvasTex(1024, 640, (ctx, w, h) => {
    wood(ctx, w, h, '#c4925e', 3);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const q = rng(12);
    const letters = (txt, y, size, col, spread) => {
      ctx.font = `400 ${size}px ${HAND}`;
      const ws = [...txt].map((c) => ctx.measureText(c).width * spread); const tot = ws.reduce((a, b) => a + b, 0);
      let x = w / 2 - tot / 2;
      [...txt].forEach((c, k) => {
        ctx.save(); ctx.translate(x + ws[k] / 2, y + (q() - 0.5) * size * 0.12); ctx.rotate((q() - 0.5) * 0.16);
        ctx.lineWidth = size * 0.13; ctx.strokeStyle = INK; ctx.strokeText(c, 0, 0); ctx.fillStyle = col; ctx.fillText(c, 0, 0); ctx.restore();
        x += ws[k];
      });
    };
    letters('waiting for', 170, 190, '#fff6e0', 1.06);
    letters('SAM', 410, 330, '#ffd23f', 1.12);
    const hand = (x, y, s, col, rot) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = col; ctx.globalAlpha = 0.88;
      ctx.beginPath(); ctx.ellipse(0, 0, 30 * s, 34 * s, 0, 0, Math.PI * 2); ctx.fill();
      [[-34, -40, -0.5], [-16, -58, -0.2], [4, -62, 0], [24, -54, 0.25], [44, -18, 1.1]].forEach(([fx, fy, fr]) => { ctx.save(); ctx.translate(fx * s, fy * s); ctx.rotate(fr); ctx.beginPath(); ctx.ellipse(0, 0, 9 * s, 24 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); });
      ctx.restore();
    };
    hand(120, 470, 1.25, '#3d7fe0', -0.3); hand(905, 500, 0.9, '#e8483f', 0.25);
    ctx.fillStyle = '#fff6e0'; for (const [dx, dl] of [[300, 46], [318, 26], [716, 38]]) { ctx.fillRect(dx, 250, 9, dl); }
  });
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.22), new THREE.MeshLambertMaterial({map: st}));
  sp.position.set(0, 1.75, 0.085); sign.add(sp);
  W.sign = sign;
  // the block that gets carried
  W.carry = box(W.scene, 1, 0.45, 1, '#ffc233', 0, -50, 0, {unique: true});
  W.setTreehouse = ({walls: nw = 999, roof: rf = true, ring: nr = 38}) => {
    W.walls.forEach((m, i) => { m.visible = i < nw; m.scale.setScalar(1); });
    W.roof.visible = rf; W.inner.visible = rf;
    W.ring.forEach((m, i) => { m.visible = i < nr; m.scale.setScalar(1); m.position.copy(m.userData.home); });
  };
}

// ------------------------------------------------------------------
function buildHouses(W) {
  // three abandoned little houses that get deleted one after another
  W.houses = [];
  const defs = [[-130, '#7f9cc4', '#5d7aa6'], [-121, '#c98a80', '#a8685f'], [-112, '#96b98a', '#74996a']];
  const r = rng(99);
  defs.forEach(([cx, c1, c2], hi) => {
    const cells = [];
    for (let L = 0; L < 4; L++) for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) {
      if (Math.abs(x) !== 2 && Math.abs(z) !== 2) continue;
      if (z === 2 && x === 0 && L < 2) continue;
      if (z === 2 && Math.abs(x) === 1 && L === 2) continue;
      cells.push({p: [x, L + 0.5, z], c: (x + z + L) % 2 ? c1 : c2});
    }
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) cells.push({p: [x, 4.3, z], c: '#77706c', s: [1.1, 0.6, 1.1]});
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) cells.push({p: [x, 4.9, z], c: '#6a6360', s: [1.1, 0.6, 1.1]});
    const im = new THREE.InstancedMesh(boxGeo(1, 1, 1), edgeMat('#ffffff'), cells.length);
    im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    const col = new THREE.Color();
    cells.forEach((c, i) => {
      im.setColorAt(i, col.set(c.c));
      c.v = [(c.p[0] + (r() - 0.5) * 2) * 0.9, 2.5 + r() * 3.5, (c.p[2] + (r() - 0.5) * 2) * 0.9 + 1.2];
      c.delay = r() * 0.3 + (4.9 - c.p[1]) * 0.03;
      c.spin = [(r() - 0.5) * 8, (r() - 0.5) * 8, (r() - 0.5) * 8];
    });
    const grp = new THREE.Group(); grp.position.set(cx, 0, 0); W.scene.add(grp); grp.add(im);
    const label = makeStatus(); label.position.set(0, 7.2, 0); grp.add(label);
    const ob = new THREE.Group(); ob.position.set(-2.2, 0, 4.3); ob.rotation.set(0, 0.12 - hi * 0.1, (hi - 1) * 0.07); grp.add(ob);
    box(ob, 0.18, 1.3, 0.18, '#7a5f48', 0, 0.65, 0); box(ob, 2.3, 0.95, 0.12, '#a58a6c', 0, 1.5, 0.06);
    ob.add(paintPlane(2.2, 0.86, 660, 258, (ctx, w, h) => {
      wood(ctx, w, h, '#a58a6c', 40 + hi);
      ctx.font = `400 ${hi === 1 ? 118 : 128}px ${HAND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff6e0';
      ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(53,31,34,0.8)';
      const txt = ["mia's house", 'tom + jo', 'best base ever'][hi];
      ctx.strokeText(txt, w / 2, h / 2 + 6); ctx.fillText(txt, w / 2, h / 2 + 6);
    }, 0, 1.5, 0.125));
    W.houses.push({grp, im, cells, label});
  });
  const o = new THREE.Object3D();
  W.setHouse = (i, dt, days) => {
    const h = W.houses[i];
    h.cells.forEach((c, k) => {
      const u = Math.max(0, dt - c.delay);
      const s = Math.max(0, 1 - u / 0.7);
      o.position.set(c.p[0] + c.v[0] * u, c.p[1] + c.v[1] * u, c.p[2] + c.v[2] * u);
      o.rotation.set(c.spin[0] * u, c.spin[1] * u, c.spin[2] * u);
      const b = c.s || [1, 1, 1]; o.scale.set(b[0] * s, b[1] * s, b[2] * s);
      o.updateMatrix(); h.im.setMatrixAt(k, o.matrix);
    });
    h.im.instanceMatrix.needsUpdate = true;
    const deleted = dt > 0;
    const txt = deleted ? 'deleted' : `day ${days}`;
    if (h.label.userData.last !== txt) {
      h.label.userData.draw(txt, deleted ? '#ff9c8c' : (days >= 28 ? '#ffd23f' : '#ffffff'));
      h.label.userData.last = txt;
    }
    const pop = deleted ? 1 + 0.35 * Math.max(0, 1 - dt / 0.25) : 1;
    const fade = deleted ? Math.max(0, 1 - Math.max(0, dt - 1.0) / 0.3) : 1;
    h.label.scale.set(h.label.userData.base[0] * pop, h.label.userData.base[1] * pop, 1);
    h.label.material.opacity = fade;
  };
}

// ------------------------------------------------------------------
function buildFx(W) {
  // little burst of cubes for "block placed"
  const bm = new THREE.MeshBasicMaterial({color: '#fff3b0', transparent: true});
  const burst = new THREE.Group(); W.scene.add(burst);
  const r = rng(55);
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(boxGeo(0.16, 0.16, 0.16), bm);
    const a = (i / 14) * Math.PI * 2;
    m.userData.v = [Math.cos(a) * (1.4 + r() * 1.4), 1.2 + r() * 2.2, Math.sin(a) * (1.4 + r() * 1.4)];
    burst.add(m);
  }
  burst.visible = false;
  W.setBurst = (pos, dt, scale = 1) => {
    burst.visible = dt > 0 && dt < 0.55;
    if (!burst.visible) return;
    burst.position.set(pos[0], pos[1], pos[2]);
    const u = dt / 0.55;
    burst.children.forEach((m) => {
      const v = m.userData.v;
      m.position.set(v[0] * dt * scale, v[1] * dt * scale - 3 * dt * dt, v[2] * dt * scale);
      m.scale.setScalar((1 - u) * 1.6 * scale);
      m.rotation.set(dt * 7, dt * 5, 0);
    });
  };
  // spawn beam
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 14, 20, 1, true), new THREE.MeshBasicMaterial({color: '#9fe8ff', transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, fog: false}));
  beam.visible = false; W.scene.add(beam); W.beam = beam;
}
