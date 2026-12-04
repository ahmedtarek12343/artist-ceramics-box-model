// Builds everything once: a sunny toy town, the button, the sign, chickens, the duck, clones, the moon.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {box, boxGeo, edgeMat, canvasTex, rng, makeAvatar, makeBubble, faceSet, INK, HAND} from './kit.js';

export const HERO = {skin: '#f2c9a0', shirt: '#ff9a1f', pants: '#2b3350', hair: '#1c1a20', accent: '#ffffff', stripe: true, style: 'sam', eye: '#5a3216'};
export const NEWBIE = {skin: '#c98a5e', shirt: '#3fbf6a', pants: '#3a3f55', hair: '#e8c15a', accent: '#ffffff', backpack: '#ff6fa3', cap: '#7a4fe0', style: 'leo'};
export const CAP_Y = 1.2, CAP_H = 0.5;      // centre and height of the button cap
export const NCH = 60;                      // chickens
export const NPART = 170;                   // loose particles (embers, snow, dust, ...)
export const HOUSES = [
  [-7, -9.5, '#ffd166', '#d1495b'], [0.5, -12.5, '#ef6f6c', '#3d5a80'], [7.5, -10.5, '#7fc8f8', '#e07a2f'],
  [-14.5, -1, '#b8e986', '#d1495b'], [11.5, -3.5, '#f7a8c8', '#2a9d8f'], [-10.5, 7.5, '#c9a0ff', '#e07a2f'],
  [11, 7, '#ffd166', '#2a9d8f'], [15.5, -15, '#b8e986', '#3d5a80'], [-16.5, -14, '#7fc8f8', '#d1495b'],
  [-3.5, 16, '#ef6f6c', '#2a9d8f'], [9.5, 18, '#c9a0ff', '#3d5a80'],
];
export const TREES = [[4, -5.5], [9, -1.5], [-4, -13], [13.5, -8.5], [-14.5, 4], [-18, -7], [3.5, -17], [-6.5, 3.5], [16, 2]];
export const CLONES = [[-3.0, -1.4], [2.7, -2.0], [-5.0, 0.9], [4.9, -0.9], [-2.0, -4.4], [1.3, -4.8], [5.6, -4.0], [-6.2, -3.6], [-7.5, 1.5], [8, -2.5], [-4.2, -7], [3.8, -7.5], [0, -7.8], [-8.5, -6.5]];

const inkMat = new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide});
function hull(mesh, s = 1.07) { const h = new THREE.Mesh(mesh.geometry, inkMat); h.scale.setScalar(s); mesh.add(h); return mesh; }

function wood(ctx, w, h, base, seed) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  const q = rng(seed);
  for (let i = 0; i < 24; i++) {
    ctx.strokeStyle = `rgba(70,45,25,${0.08 + q() * 0.14})`; ctx.lineWidth = 2 + q() * 4;
    const yy = q() * h; ctx.beginPath(); ctx.moveTo(0, yy); ctx.bezierCurveTo(w * 0.3, yy + q() * 26 - 13, w * 0.7, yy + q() * 26 - 13, w, yy + q() * 18 - 9); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(70,45,25,0.5)'; ctx.lineWidth = Math.max(8, h * 0.022); ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - 2 * ctx.lineWidth, h - 2 * ctx.lineWidth);
}
// brush lettering: a few offset passes so it looks painted by hand
function brush(ctx, txt, x, y, size, col, rot = 0, seed = 1) {
  const q = rng(seed);
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.font = `400 ${size}px ${HAND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.strokeStyle = col; ctx.fillStyle = col;
  for (let i = 0; i < 5; i++) { ctx.globalAlpha = 0.55; ctx.lineWidth = size * (0.05 + q() * 0.05); ctx.strokeText(txt, (q() - 0.5) * size * 0.03, (q() - 0.5) * size * 0.03); }
  ctx.globalAlpha = 1; ctx.fillText(txt, 0, 0);
  ctx.restore();
}

export function buildWorld() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#cfeaff', 40, 190);
  const W = {scene};

  // ---- sky dome ----
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {top: {value: new THREE.Color('#2f7fe6')}, bot: {value: new THREE.Color('#bfe9ff')}},
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 bot;
      void main(){ float h = clamp(normalize(vP).y * 1.6 + 0.12, 0.0, 1.0); h = h*h*(3.0-2.0*h);
      gl_FragColor = vec4(mix(bot, top, h), 1.0);
      #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(380, 24, 16), skyMat);
  sky.renderOrder = -10; scene.add(sky);
  W.skyMat = skyMat;

  const cloudMat = new THREE.MeshBasicMaterial({color: '#ffffff', fog: false, transparent: true, opacity: 0.92});
  const clouds = new THREE.Group();
  const cr = rng(11);
  const cloud = (n) => {
    const g = new THREE.Group();
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(boxGeo(10 + cr() * 10, 3 + cr() * 2, 6 + cr() * 5), cloudMat);
      m.position.set((j - n / 2) * 7 + cr() * 3, cr() * 2.5, cr() * 4); g.add(m);
    }
    return g;
  };
  for (let i = 0; i < 18; i++) { const g = cloud(2 + Math.floor(cr() * 3)); g.position.set(-170 + cr() * 340, 36 + cr() * 30, -60 - cr() * 150); clouds.add(g); }
  scene.add(clouds);
  W.clouds = clouds; W.cloudMat = cloudMat;
  // a few low clouds that only show up when he is fifty feet tall
  W.gcl = new THREE.Group();
  [[-14, 15, 0, 0.34], [5.5, 19, -10, 0.42], [-2, 9.5, 5, 0.26]].forEach(([x, y, z, s]) => { const g = cloud(3); g.position.set(x, y, z); g.scale.setScalar(s); W.gcl.add(g); });
  scene.add(W.gcl);

  // ---- lights ----
  const hemi = new THREE.HemisphereLight('#dcebff', '#7fae62', 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3d6', 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 26; sc.bottom = -22; sc.near = 1; sc.far = 130;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target);
  W.hemi = hemi; W.sun = sun;
  W.glow = new THREE.PointLight('#ff3020', 0, 9, 1.6); W.glow.position.set(0, 1.9, 0.5); scene.add(W.glow);

  // ---- ground (studded baseplate) ----
  const studTex = canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = 64 + i * 128, y = 64 + j * 128;
      ctx.fillStyle = 'rgba(0,0,0,0.13)'; ctx.beginPath(); ctx.arc(x + 3, y + 4, 36, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 36, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 3; ctx.stroke();
    }
  });
  studTex.wrapS = studTex.wrapT = THREE.RepeatWrapping; studTex.repeat.set(350, 350);
  const groundMat = new THREE.MeshLambertMaterial({color: '#6fcf5c', map: studTex});
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  W.groundMat = groundMat;

  // lava: a glowing sheet just above the grass
  const lavaTex = canvasTex(512, 512, (ctx) => {
    ctx.fillStyle = '#e8380c'; ctx.fillRect(0, 0, 512, 512);
    const q = rng(5);
    for (let i = 0; i < 70; i++) {
      const x = q() * 512, y = q() * 512, r = 20 + q() * 70;
      for (const [dx, dy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) {
        const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        const hot = q() < 0.5;
        g.addColorStop(0, hot ? 'rgba(255,236,120,0.95)' : 'rgba(120,20,10,0.8)'); g.addColorStop(0.5, hot ? 'rgba(255,150,30,0.6)' : 'rgba(150,30,10,0.4)'); g.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.fillStyle = g; ctx.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
      }
    }
  });
  lavaTex.wrapS = lavaTex.wrapT = THREE.RepeatWrapping; lavaTex.repeat.set(26, 26);
  W.lava = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshBasicMaterial({map: lavaTex}));
  W.lava.rotation.x = -Math.PI / 2; W.lava.position.y = 0.05; W.lava.visible = false; scene.add(W.lava);
  W.lavaTex = lavaTex;

  // path of stone slabs leading to the button, and some flowers
  const dr = rng(3);
  for (let i = 0; i < 9; i++) box(scene, 1.05, 0.08, 0.95, ['#d9d2c2', '#cfc7b4', '#e2dccd'][i % 3], -9.2 + i * 1.02, 0.04, -0.3 + Math.sin(i * 1.3) * 0.18, {rot: [0, (dr() - 0.5) * 0.3, 0], cast: false});
  for (let i = 0; i < 46; i++) {
    const a = dr() * Math.PI * 2, r = 2.2 + dr() * 12; const x = Math.sin(a) * r, z = Math.cos(a) * r * 0.9 - 2;
    if (z > -0.9 && z < 0.5 && x < 0) continue;
    box(scene, 0.07, 0.3, 0.07, '#3f9c4a', x, 0.15, z, {cast: false});
    box(scene, 0.24, 0.16, 0.24, ['#ff6fa3', '#ffd23f', '#ffffff', '#ff8a3a', '#b98cff'][i % 5], x, 0.36, z);
  }

  // ---- the button ----
  const ped = new THREE.Group(); scene.add(ped); W.ped = ped;
  box(ped, 1.25, 0.22, 1.25, '#5c6270', 0, 0.11, 0);
  const haz = canvasTex(256, 128, (ctx) => {
    ctx.fillStyle = '#ffd21f'; ctx.fillRect(0, 0, 256, 128); ctx.fillStyle = '#23232b';
    for (let i = -2; i < 8; i++) { ctx.beginPath(); ctx.moveTo(i * 64, 128); ctx.lineTo(i * 64 + 32, 128); ctx.lineTo(i * 64 + 96, 0); ctx.lineTo(i * 64 + 64, 0); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = 'rgba(40,25,20,0.6)'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 246, 118);
  });
  const col = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.92), new THREE.MeshLambertMaterial({map: haz}));
  col.position.y = 0.53; col.castShadow = true; col.receiveShadow = true; ped.add(col);
  box(ped, 1.1, 0.12, 1.1, '#7b8291', 0, 0.9, 0);
  W.capMat = new THREE.MeshLambertMaterial({color: '#ee2a1e', emissive: '#ff2010', emissiveIntensity: 0});
  const cap = new THREE.Mesh(new RoundedBoxGeometry(0.9, CAP_H, 0.9, 5, 0.17), W.capMat);
  cap.position.y = CAP_Y; cap.castShadow = true; hull(cap, 1.06); ped.add(cap); W.cap = cap;
  const shine = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.12), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.55}));
  shine.rotation.x = -Math.PI / 2; shine.position.set(-0.16, CAP_H / 2 + 0.004, -0.2); cap.add(shine);
  // ...and what it looks like once he IS the button
  W.capFaces = faceSet(HERO.eye);
  W.capFaceMat = new THREE.MeshBasicMaterial({map: W.capFaces.surprised, transparent: true, depthWrite: false});
  W.capFace = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.5), W.capFaceMat);
  W.capFace.position.set(0, 0.0, 0.456); cap.add(W.capFace);
  W.capHair = new THREE.Group(); cap.add(W.capHair);
  box(W.capHair, 0.78, 0.12, 0.74, HERO.hair, 0, CAP_H / 2 + 0.05, -0.02);
  box(W.capHair, 0.3, 0.12, 0.1, HERO.hair, -0.2, CAP_H / 2 - 0.02, 0.4);
  box(W.capHair, 0.22, 0.14, 0.22, HERO.hair, 0.12, CAP_H / 2 + 0.17, -0.05);
  // shockwave ring on the ground
  W.ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.0, 48), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false, fog: false, side: THREE.DoubleSide}));
  W.ring.rotation.x = -Math.PI / 2; W.ring.position.y = 0.09; W.ring.visible = false; scene.add(W.ring);

  // ---- the sign ----
  const sign = new THREE.Group(); scene.add(sign); W.sign = sign;
  box(sign, 0.2, 2.4, 0.2, '#8a5a34', 0.1, 1.2, -0.08);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 1.25), new THREE.MeshLambertMaterial({map: canvasTex(820, 500, (ctx) => {
    wood(ctx, 820, 500, '#e9d3a4', 21);
    brush(ctx, 'DO NOT', 400, 150, 190, '#d3211c', -0.04, 4);
    brush(ctx, 'PRESS', 420, 320, 210, '#d3211c', 0.03, 9);
    brush(ctx, 'seriously.', 610, 448, 62, '#3a2a22', -0.05, 2);
    ctx.fillStyle = '#d3211c'; for (const [x, y, l] of [[236, 235, 44], [575, 398, 30], [655, 232, 26]]) { ctx.fillRect(x, y, 9, l); ctx.beginPath(); ctx.arc(x + 4.5, y + l, 7, 0, 7); ctx.fill(); }
  })}));
  board.position.set(0, 2.78, 0.04); board.castShadow = true; sign.add(board);
  box(sign, 2.15, 1.35, 0.1, '#b98552', 0, 2.78, -0.03);
  for (const [x, y] of [[-0.93, 3.33], [0.93, 3.33], [-0.93, 2.23], [0.93, 2.23]]) box(sign, 0.07, 0.07, 0.04, '#55504a', x, y, 0.06, {cast: false});
  sign.userData.base = [0.42, 0, -1.25, -0.07, 0.035];

  // duck's resignation
  const qs = new THREE.Group(); scene.add(qs); W.quitSign = qs;
  box(qs, 0.08, 0.8, 0.08, '#8a5a34', 0, 0.4, -0.03);
  const qb = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.56), new THREE.MeshLambertMaterial({map: canvasTex(380, 224, (ctx) => { wood(ctx, 380, 224, '#f1e2bd', 8); brush(ctx, 'i quit.', 190, 112, 116, '#2e2422', -0.05, 6); })}));
  qb.position.set(0, 0.95, 0.03); qs.add(qb);
  box(qs, 1.0, 0.61, 0.05, '#b98552', 0, 0.95, 0);

  // ---- houses and trees ----
  const hf = faceSet(HERO.eye);
  W.houses = HOUSES.map(([x, z, wall, roof], i) => {
    const g = new THREE.Group();
    box(g, 4, 3, 4, wall, 0, 1.5, 0);
    box(g, 4.7, 0.6, 4.7, roof, 0, 3.3, 0); box(g, 3.5, 0.6, 3.5, roof, 0, 3.9, 0); box(g, 2.2, 0.6, 2.2, roof, 0, 4.5, 0);
    box(g, 0.6, 1.3, 0.6, '#8d5b4c', 1.2, 4.3, -0.8);
    const deco = new THREE.Group(); g.add(deco);
    box(deco, 0.95, 1.7, 0.12, '#7a4b2a', 0, 0.85, 2.03); box(deco, 0.14, 0.14, 0.08, '#ffd23f', 0.28, 0.85, 2.12, {cast: false});
    for (const sx of [-1.25, 1.25]) { box(deco, 0.95, 0.95, 0.1, '#ffffff', sx, 1.95, 2.02); box(deco, 0.72, 0.72, 0.06, '#9fdcff', sx, 1.95, 2.07, {cast: false}); }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.1), new THREE.MeshBasicMaterial({map: hf.happy, transparent: true, depthWrite: false}));
    face.position.set(0, 1.55, 2.03); face.visible = false; g.add(face);
    const hair = new THREE.Group(); g.add(hair); hair.visible = false;
    box(hair, 2.6, 0.5, 2.6, HERO.hair, 0, 5.0, 0); box(hair, 1.0, 0.45, 1.0, HERO.hair, 0.5, 5.45, -0.2);
    const ry = Math.atan2(-x, 1.5 - z);
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    return {g, deco, face, hair, x, z, ry, ph: i * 1.7};
  });
  W.trees = TREES.map(([x, z], i) => {
    const g = new THREE.Group(); const s = 0.85 + (i % 3) * 0.18;
    box(g, 0.6, 2.2, 0.6, '#8a5a34', 0, 1.1, 0);
    box(g, 2.6, 1.5, 2.6, '#3fa652', 0, 2.9, 0); box(g, 1.9, 1.2, 1.9, '#4fbf5a', 0.15, 4.1, -0.1); box(g, 1.1, 0.9, 1.1, '#63cf6c', 0, 5.0, 0.1);
    g.scale.setScalar(s); g.position.set(x, 0, z); scene.add(g);
    return {g, x, z, s, ph: i * 2.3};
  });

  // ---- chickens (instanced) ----
  const CP = [ // w h d  x y z  colour
    [0.56, 0.46, 0.7, 0, 0.45, 0, '#fdfdf6'], [0.64, 0.26, 0.42, 0, 0.47, -0.03, '#ecece0'], [0.3, 0.3, 0.16, 0, 0.68, -0.4, '#fdfdf6'],
    [0.34, 0.34, 0.34, 0, 0.84, 0.3, '#fdfdf6'], [0.1, 0.14, 0.24, 0, 1.07, 0.3, '#e8342c'], [0.16, 0.1, 0.14, 0, 0.8, 0.52, '#ffb020'],
    [0.1, 0.12, 0.06, 0, 0.69, 0.49, '#e8342c'], [0.36, 0.08, 0.08, 0, 0.9, 0.38, '#1c1a20'],
    [0.08, 0.24, 0.08, -0.13, 0.12, 0, '#ff9a1f'], [0.08, 0.24, 0.08, 0.13, 0.12, 0, '#ff9a1f'],
    [0.4, 0.13, 0.4, 0, 1.06, 0.28, HERO.hair], [0.2, 0.1, 0.08, -0.08, 0.98, 0.48, HERO.hair],
  ];
  const chParts = CP.map(([w, h, d, x, y, z, c], k) => {
    const m = new THREE.InstancedMesh(boxGeo(w, h, d), edgeMat(c), NCH);
    m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; scene.add(m);
    return {m, off: new THREE.Matrix4().makeTranslation(x, y, z)};
  });
  const dummy = new THREE.Object3D(), tmp = new THREE.Matrix4();
  W.ch = {
    comb: chParts[4].m, hair: [chParts[10].m, chParts[11].m],
    set(i, x, y, z, ry = 0, rx = 0, rz = 0, s = 1, sy = 1) {
      dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz, 'YXZ'); dummy.scale.set(s, s * sy, s); dummy.updateMatrix();
      for (const p of chParts) { tmp.multiplyMatrices(dummy.matrix, p.off); p.m.setMatrixAt(i, tmp); }
    },
    commit() { for (const p of chParts) p.m.instanceMatrix.needsUpdate = true; },
  };

  // ---- loose particles ----
  W.partsMat = new THREE.MeshBasicMaterial({color: '#ffffff'});
  const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), W.partsMat, NPART);
  pm.frustumCulled = false; scene.add(pm);
  W.parts = {
    set(i, x, y, z, s, r = 0) { dummy.position.set(x, y, z); dummy.rotation.set(r, r * 1.3, r * 0.7); dummy.scale.setScalar(s); dummy.updateMatrix(); pm.setMatrixAt(i, dummy.matrix); },
    commit() { pm.instanceMatrix.needsUpdate = true; },
  };

  // ---- the duck in a suit ----
  W.duck = makeDuck(); scene.add(W.duck.root);

  // ---- the moon ----
  const moon = new THREE.Group(); scene.add(moon); W.moon = moon;
  const mm = new THREE.Mesh(new RoundedBoxGeometry(13, 13, 13, 4, 2.4), new THREE.MeshLambertMaterial({color: '#d5d9e3'}));
  mm.castShadow = true; hull(mm, 1.025); moon.add(mm);
  for (const [x, y, s] of [[-3.6, 3.4, 2.2], [3.8, -3.2, 2.8], [3.3, 3.9, 1.4], [-4.2, -3.6, 1.6]]) box(moon, s, s, 0.3, '#b3b8c6', x, y, 6.42, {cast: false});
  box(moon, 0.3, 2.4, 2.4, '#b3b8c6', -6.42, 1.5, 1, {cast: false}); box(moon, 2.6, 0.3, 2.6, '#b3b8c6', 1, 6.42, -1, {cast: false});
  W.moonFaceMat = new THREE.MeshBasicMaterial({map: faceSet(null).worried, transparent: true, depthWrite: false});
  const mf = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), W.moonFaceMat); mf.position.set(0, 0, 6.6); moon.add(mf);
  W.moonFaces = faceSet(null);

  // ---- the crack in the sky ----
  const crackTex = canvasTex(1024, 768, (ctx) => {
    let q = rng(42);
    const branch = (x, y, a, len, w, depth) => {
      ctx.beginPath(); ctx.moveTo(x, y);
      let px = x, py = y; const kids = [];
      for (let i = 0; i < len; i++) { a += (q() - 0.5) * 1.3; px += Math.cos(a) * 24; py += Math.sin(a) * 24; ctx.lineTo(px, py); if (depth < 3 && q() < 0.3) kids.push([px, py, a + (q() < 0.5 ? 0.8 : -0.8)]); }
      ctx.lineWidth = w; ctx.stroke();
      for (const k of kids) branch(k[0], k[1], k[2], Math.floor(len * 0.6), w * 0.62, depth + 1);
    };
    ctx.lineJoin = 'miter'; ctx.lineCap = 'round';
    for (const [colr, mul, blur] of [['rgba(255,120,220,0.9)', 2.4, 26], ['#ffffff', 1, 8]]) {
      ctx.strokeStyle = colr; ctx.shadowColor = '#ff7ae0'; ctx.shadowBlur = blur;
      q = rng(42);
      for (let i = 0; i < 7; i++) branch(512, 384, i * 0.9 + 0.3, 13, 11 * mul, 0);
    }
  });
  W.crack = new THREE.Mesh(new THREE.PlaneGeometry(190, 142), new THREE.MeshBasicMaterial({map: crackTex, transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending}));
  W.crack.visible = false; W.crack.renderOrder = -5; scene.add(W.crack);

  buildFx(W);

  // ---- actors ----
  W.hero = makeAvatar(HERO); scene.add(W.hero.root);
  W.newbie = makeAvatar(NEWBIE); scene.add(W.newbie.root);
  W.clones = CLONES.map(() => { const a = makeAvatar(HERO); scene.add(a.root); return a; });
  return W;
}

function makeDuck() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const Y = '#ffd92e', O = '#ff8a1f', NAVY = '#262b44';
  const legs = [-0.14, 0.14].map((x) => { const g = new THREE.Group(); g.position.set(x, 0.22, 0); body.add(g); box(g, 0.1, 0.22, 0.1, O, 0, -0.11, 0); box(g, 0.22, 0.06, 0.3, O, 0, -0.19, 0.07); return g; });
  hull(box(body, 0.56, 0.5, 0.6, Y, 0, 0.5, 0), 1.06);
  box(body, 0.62, 0.4, 0.66, NAVY, 0, 0.44, 0);
  box(body, 0.22, 0.36, 0.04, '#ffffff', 0, 0.46, 0.33, {cast: false}); box(body, 0.09, 0.26, 0.04, '#e8342c', 0, 0.44, 0.35, {cast: false}); box(body, 0.13, 0.08, 0.05, '#e8342c', 0, 0.6, 0.35, {cast: false});
  box(body, 0.3, 0.22, 0.14, Y, 0, 0.72, -0.34);
  const wings = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.38, 0.66, 0); body.add(g); box(g, 0.14, 0.4, 0.32, NAVY, 0, -0.18, 0); box(g, 0.12, 0.1, 0.26, Y, 0, -0.42, 0); return g; });
  const head = new THREE.Group(); head.position.set(0, 0.76, 0.04); body.add(head);
  hull(box(head, 0.46, 0.42, 0.44, Y, 0, 0.21, 0), 1.07);
  box(head, 0.32, 0.1, 0.28, O, 0, 0.13, 0.34);
  const beakLo = box(head, 0.26, 0.06, 0.22, '#e8701a', 0, 0.06, 0.31);
  const eyes = {};
  for (const k of ['normal', 'angry', 'sad']) eyes[k] = canvasTex(256, 128, (ctx) => {
    for (const sx of [-1, 1]) {
      const x = 128 + sx * 62;
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(x, 74, 30, 36, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1c1a20'; ctx.beginPath(); ctx.arc(x - sx * 6, 78, 15, 0, 7); ctx.fill();
      ctx.lineCap = 'round'; ctx.lineWidth = 16; ctx.beginPath();
      if (k === 'angry') { ctx.moveTo(x - sx * 44, 12); ctx.lineTo(x + sx * 26, 46); }
      else if (k === 'sad') { ctx.moveTo(x - sx * 40, 40); ctx.lineTo(x + sx * 26, 14); }
      else { ctx.moveTo(x - 30, 22); ctx.lineTo(x + 30, 22); }
      ctx.stroke();
    }
  });
  const eyeMat = new THREE.MeshBasicMaterial({map: eyes.normal, transparent: true, depthWrite: false});
  const eye = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.22), eyeMat); eye.position.set(0, 0.3, 0.226); head.add(eye);
  const hat = new THREE.Group(); hat.position.set(0, 0.42, 0); head.add(hat);
  box(hat, 0.54, 0.05, 0.54, '#1b1b22', 0, 0.025, 0); box(hat, 0.34, 0.2, 0.34, '#1b1b22', 0, 0.15, 0); box(hat, 0.35, 0.05, 0.35, '#e8342c', 0, 0.08, 0, {cast: false});
  const bag = new THREE.Group(); root.add(bag);
  box(bag, 0.36, 0.26, 0.1, '#8a5a34', 0, 0, 0); box(bag, 0.14, 0.07, 0.04, '#5a3a22', 0, 0.16, 0); box(bag, 0.08, 0.06, 0.02, '#ffd23f', 0, 0.04, 0.06, {cast: false});
  const bubble = makeBubble(1.5); bubble.position.set(0, 1.5, 0); bubble.visible = false; root.add(bubble);
  const d = {
    root, body, head, legs, wings, hat, bag, bubble, beakLo,
    setEyes(k) { if (eyeMat.map !== eyes[k]) { eyeMat.map = eyes[k]; eyeMat.needsUpdate = true; } },
    reset() {
      root.visible = false; root.scale.setScalar(1); root.rotation.set(0, 0, 0); body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
      head.rotation.set(0, 0, 0); for (const l of legs) l.rotation.set(0, 0, 0); for (const w of wings) w.rotation.set(0, 0, 0);
      hat.visible = true; bag.visible = true; bag.position.set(0.5, 0.3, 0.05); bag.rotation.set(0, 0, 0); bubble.visible = false; beakLo.position.y = 0.06; d.setEyes('normal');
    },
    run(t, k = 1) {
      const ph = t * 26; legs[0].rotation.x = Math.sin(ph) * 0.9 * k; legs[1].rotation.x = -Math.sin(ph) * 0.9 * k;
      body.position.y = Math.abs(Math.sin(ph)) * 0.07 * k; body.rotation.z = Math.sin(ph) * 0.1 * k;
      wings[0].rotation.z = -1.9 - Math.sin(ph * 0.7) * 0.5; wings[1].rotation.z = 1.9 + Math.sin(ph * 0.7 + 1) * 0.5;
    },
    say(lines, pop) {
      const key = lines.join('|'); if (bubble.userData.last !== key) { bubble.userData.draw(lines); bubble.userData.last = key; }
      bubble.visible = pop > 0.01; bubble.scale.set(bubble.userData.base[0] * pop, bubble.userData.base[1] * pop, 1);
    },
  };
  d.reset();
  return d;
}

function buildFx(W) {
  const bm = new THREE.MeshBasicMaterial({color: '#fff3b0', transparent: true});
  const burst = new THREE.Group(); W.scene.add(burst);
  const r = rng(55);
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(boxGeo(0.16, 0.16, 0.16), bm);
    const a = (i / 16) * Math.PI * 2;
    m.userData.v = [Math.cos(a) * (1.6 + r() * 1.6), 1.4 + r() * 2.6, Math.sin(a) * (1.6 + r() * 1.6)];
    burst.add(m);
  }
  burst.visible = false;
  W.setBurst = (pos, dt, scale = 1) => {
    burst.visible = dt > 0 && dt < 0.5;
    if (!burst.visible) return;
    burst.position.set(pos[0], pos[1], pos[2]);
    const u = dt / 0.5;
    burst.children.forEach((m) => {
      const v = m.userData.v;
      m.position.set(v[0] * dt * scale, v[1] * dt * scale - 4 * dt * dt, v[2] * dt * scale);
      m.scale.setScalar((1 - u) * 1.7 * scale); m.rotation.set(dt * 7, dt * 5, 0);
    });
  };
}
