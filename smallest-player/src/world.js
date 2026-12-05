// Builds everything once: a sunny toy town, the townspeople (each as tall as their friend count), Max, his bots,
// the tiny hero, chickens, a sunflower and the update message in the sky.
import * as THREE from 'three';
import {box, boxGeo, edgeMat, canvasTex, rng, makeAvatar, INK, HAND, FONT} from './kit.js';

export const HERO = {name: '0 friends', skin: '#f2c9a0', shirt: '#ff9a1f', pants: '#2b3350', hair: '#1c1a20', accent: '#ffffff', stripe: true, style: 'sam', eye: '#5a3216', bubbleW: 2.4};
export const MAXC = {name: '9,999 friends', skin: '#e9b98c', shirt: '#3d7fe0', pants: '#2c3552', hair: '#4e2f1c', accent: '#ffd23f', stripe: true, cap: '#ffc233', style: 'leo', bubbleW: 2.4};
export const TINY = 0.1;                      // zero friends
export const MAXS = 32;                       // Max, before the update
export const HS = [1.6, 0, 3.4];              // where the hero lives, in the grass
export const MX = [-6, 0, -34];               // where Max stands
export const SF = [2.35, 0, 2.75];            // the sunflower
export const NCH = 14;
export const NPART = 120;
// townspeople: position, facing, friends, colours
export const PEOPLE = [
  [-2.2, 1.0, 0.6, 7, '#e0483c', '#2c3552', '#4e2f1c', 'leo', '#2f5fd0'], [3.6, -1.2, -2.4, 12, '#4fbf5a', '#3a3f55', '#e8c15a', 'sam'],
  [-4.4, -2.6, 1.9, 5, '#9a5fe0', '#2b3350', '#1c1a20', 'leo', '#ff6fa3'], [0.4, -4.2, 2.7, 9, '#33c4c9', '#34405e', '#6b4226', 'sam'],
  [5.6, 2.2, -1.2, 3, '#ffc233', '#2c3552', '#c94f2a', 'leo', '#e8483f'], [-6.6, 2.4, 0.9, 15, '#ff6fa3', '#3a3f55', '#2a1a12', 'sam'],
  [7.4, -4.4, -2.2, 8, '#e8eef4', '#2c3552', '#4e2f1c', 'leo', '#3d7fe0'], [-1.0, 5.6, -2.6, 11, '#ff8a2a', '#2b3350', '#e8c15a', 'leo', '#4fbf5a'],
];
export const pscale = (f) => 0.62 + f * 0.045;   // one block per friend, starting from almost nothing
export const BOTS = Array.from({length: 18}, (_, i) => { const row = Math.floor(i / 6), c = i % 6; return [MX[0] + (c - 2.5) * 1.5 + (row % 2) * 0.6, MX[2] + 13 + row * 1.7]; });

const inkMat = new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide});
function hull(mesh, s = 1.07) { const h = new THREE.Mesh(mesh.geometry, inkMat); h.scale.setScalar(s); mesh.add(h); return mesh; }

export function buildWorld() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#cfeaff', 60, 320);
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
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), skyMat);
  sky.renderOrder = -10; scene.add(sky);
  W.skyMat = skyMat; W.sky = sky;

  const cloudMat = new THREE.MeshLambertMaterial({color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.55, transparent: true, opacity: 0.95});
  const cr = rng(11);
  const cloud = (n, sx = 10) => {
    const g = new THREE.Group();
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(boxGeo(sx + cr() * sx, 3 + cr() * 2, sx * 0.6 + cr() * sx * 0.5), cloudMat);
      m.position.set((j - n / 2) * sx * 0.7 + cr() * 3, cr() * 2.5, cr() * 4); g.add(m);
    }
    return g;
  };
  const clouds = new THREE.Group();
  for (let i = 0; i < 16; i++) { const g = cloud(2 + Math.floor(cr() * 3)); g.position.set(-200 + cr() * 400, 110 + cr() * 40, -120 - cr() * 200); clouds.add(g); }
  // the cloud layer Max's head pokes through
  const layer = new THREE.Group();
  for (let i = 0; i < 34; i++) { const a = cr() * Math.PI * 2, r = 9 + cr() * 60; const g = cloud(2 + Math.floor(cr() * 2), 9); if (r < 18) continue; g.position.set(MX[0] + Math.sin(a) * r, 47 + cr() * 4, MX[2] + Math.cos(a) * r * 0.8); layer.add(g); }
  clouds.add(layer); scene.add(clouds);
  W.clouds = clouds; W.cloudMat = cloudMat;

  // ---- lights ----
  const hemi = new THREE.HemisphereLight('#e6f0ff', '#b4d49a', 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3d6', 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun); scene.add(sun.target);
  W.hemi = hemi; W.sun = sun;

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
  studTex.wrapS = studTex.wrapT = THREE.RepeatWrapping; studTex.repeat.set(500, 500); studTex.anisotropy = 16;
  const groundMat = new THREE.MeshLambertMaterial({color: '#6fcf5c', map: studTex});
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  W.groundMat = groundMat;

  // a stone plaza and a path
  const dr = rng(3);
  for (let x = -4; x <= 4; x++) for (let z = -4; z <= 3; z++) if (Math.hypot(x, z) < 4.6) box(scene, 0.98, 0.06, 0.98, ['#d9d2c2', '#cfc7b4', '#e2dccd'][(x * 7 + z * 3 + 99) % 3], x * 1.0, 0.03, z * 1.0 - 1.5, {cast: false});
  // flowers and grass tufts: trees, to someone a block tall
  const FL = ['#ff6fa3', '#ffd23f', '#ffffff', '#ff8a3a', '#b98cff'];
  for (let i = 0; i < 70; i++) {
    const a = dr() * Math.PI * 2, r = 5 + dr() * 14; let x = Math.sin(a) * r, z = Math.cos(a) * r * 0.9;
    if (i < 14) { x = HS[0] + (dr() - 0.5) * 3.4; z = HS[2] + (dr() - 0.5) * 2.6 - 0.6; if (Math.hypot(x - HS[0], z - HS[2]) < 0.55 || Math.hypot(x - SF[0], z - SF[2]) < 0.4) continue; }
    box(scene, 0.06, 0.3, 0.06, '#3f9c4a', x, 0.15, z, {cast: false});
    box(scene, 0.22, 0.14, 0.22, FL[i % 5], x, 0.36, z);
    box(scene, 0.1, 0.06, 0.1, '#ffd23f', x, 0.45, z, {cast: false});
  }
  for (let i = 0; i < 40; i++) {
    const x = HS[0] + (dr() - 0.5) * 4, z = HS[2] + (dr() - 0.5) * 3 - 0.4;
    if (Math.hypot(x - HS[0], z - HS[2]) < 0.5) continue;
    for (let k = 0; k < 3; k++) box(scene, 0.025, 0.08 + dr() * 0.1, 0.025, ['#3fa652', '#4fbf5a', '#63cf6c'][k], x + (k - 1) * 0.03, 0.05, z + dr() * 0.03, {rot: [0, 0, (k - 1) * 0.3], cast: false});
  }
  for (let i = 0; i < 18; i++) box(scene, 0.05 + dr() * 0.05, 0.035, 0.05 + dr() * 0.05, ['#b9b4aa', '#a39d92', '#cfc9bf'][i % 3], HS[0] + (dr() - 0.5) * 2.4, 0.018, HS[2] + (dr() - 0.5) * 1.8, {rot: [0, dr() * 3, 0], cast: false});

  // the sunflower they end up sitting on
  const sfg = new THREE.Group(); sfg.position.set(SF[0], 0, SF[2]); scene.add(sfg); W.sunflower = sfg;
  hull(box(sfg, 0.07, 0.92, 0.07, '#3f9c4a', 0, 0.46, 0), 1.12);
  box(sfg, 0.2, 0.04, 0.09, '#4fbf5a', 0.1, 0.42, 0, {rot: [0, 0, 0.5]}); box(sfg, 0.2, 0.04, 0.09, '#4fbf5a', -0.1, 0.6, 0, {rot: [0, 0, -0.5]});
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; box(sfg, 0.2, 0.03, 0.12, '#ffd23f', Math.cos(a) * 0.26, 0.93, Math.sin(a) * 0.26, {rot: [0, -a, 0]}); }
  hull(box(sfg, 0.34, 0.06, 0.34, '#7a4b2a', 0, 0.95, 0), 1.06);

  // ---- houses and trees ----
  const HOUSES = [
    [-7, -9.5, '#ffd166', '#d1495b'], [0.5, -12.5, '#ef6f6c', '#3d5a80'], [7.5, -10.5, '#7fc8f8', '#e07a2f'],
    [-13.5, -2, '#b8e986', '#d1495b'], [12.5, -3.5, '#f7a8c8', '#2a9d8f'], [-11.5, 8.5, '#c9a0ff', '#e07a2f'],
    [11, 8, '#ffd166', '#2a9d8f'], [16.5, -16, '#b8e986', '#3d5a80'], [-17.5, -15, '#7fc8f8', '#d1495b'], [-24, 3, '#ef6f6c', '#2a9d8f'], [24, -6, '#c9a0ff', '#3d5a80'],
  ];
  W.houses = HOUSES.map(([x, z, wall, roof]) => {
    const g = new THREE.Group();
    box(g, 4, 3, 4, wall, 0, 1.5, 0);
    box(g, 4.7, 0.6, 4.7, roof, 0, 3.3, 0); box(g, 3.5, 0.6, 3.5, roof, 0, 3.9, 0); box(g, 2.2, 0.6, 2.2, roof, 0, 4.5, 0);
    box(g, 0.6, 1.3, 0.6, '#8d5b4c', 1.2, 4.3, -0.8);
    box(g, 0.95, 1.7, 0.12, '#7a4b2a', 0, 0.85, 2.03); box(g, 0.14, 0.14, 0.08, '#ffd23f', 0.28, 0.85, 2.12, {cast: false});
    for (const sx of [-1.25, 1.25]) { box(g, 0.95, 0.95, 0.1, '#ffffff', sx, 1.95, 2.02); box(g, 0.72, 0.72, 0.06, '#9fdcff', sx, 1.95, 2.07, {cast: false}); }
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z); scene.add(g);
    return g;
  });
  const TREES = [[4, -6.5], [9, -1.5], [14.5, -9.5], [-15.5, 4], [-19, -7], [-7.5, 4.5], [17, 3], [-3, 9], [6, 9.5], [21, -14], [-22, -12]];
  W.trees = TREES.map(([x, z], i) => {
    const g = new THREE.Group(); const s = 0.85 + (i % 3) * 0.18;
    box(g, 0.6, 2.2, 0.6, '#8a5a34', 0, 1.1, 0);
    box(g, 2.6, 1.5, 2.6, '#3fa652', 0, 2.9, 0); box(g, 1.9, 1.2, 1.9, '#4fbf5a', 0.15, 4.1, -0.1); box(g, 1.1, 0.9, 1.1, '#63cf6c', 0, 5.0, 0.1);
    g.scale.setScalar(s); g.position.set(x, 0, z); scene.add(g);
    return g;
  });

  // ---- chickens (instanced) ----
  const CP = [
    [0.56, 0.46, 0.7, 0, 0.45, 0, '#fdfdf6'], [0.64, 0.26, 0.42, 0, 0.47, -0.03, '#ecece0'], [0.3, 0.3, 0.16, 0, 0.68, -0.4, '#fdfdf6'],
    [0.34, 0.34, 0.34, 0, 0.84, 0.3, '#fdfdf6'], [0.1, 0.14, 0.24, 0, 1.07, 0.3, '#e8342c'], [0.16, 0.1, 0.14, 0, 0.8, 0.52, '#ffb020'],
    [0.1, 0.12, 0.06, 0, 0.69, 0.49, '#e8342c'], [0.36, 0.06, 0.06, 0, 0.92, 0.48, '#1c1a20'],
    [0.08, 0.24, 0.08, -0.13, 0.12, 0, '#ff9a1f'], [0.08, 0.24, 0.08, 0.13, 0.12, 0, '#ff9a1f'],
  ];
  const chParts = CP.map(([w, h, d, x, y, z, c]) => {
    const m = new THREE.InstancedMesh(boxGeo(w, h, d), edgeMat(c), NCH);
    m.castShadow = true; m.frustumCulled = false; scene.add(m);
    return {m, off: new THREE.Matrix4().makeTranslation(x, y, z)};
  });
  // a chicken's head is its own instance part, so it can peck: parts 2..7 move with the head
  const dummy = new THREE.Object3D(), tmp = new THREE.Matrix4(), headM = new THREE.Matrix4(), hq = new THREE.Matrix4(), hb = new THREE.Matrix4();
  W.ch = {
    set(i, x, y, z, ry = 0, peck = 0, s = 1) {
      dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.setScalar(s); dummy.updateMatrix();
      // head pivots around the neck at (0, 0.66, 0.2)
      headM.makeTranslation(0, 0.66, 0.2).multiply(hq.makeRotationX(peck)).multiply(hb.makeTranslation(0, -0.66, -0.2));
      chParts.forEach((p, k) => {
        tmp.copy(dummy.matrix); if (k >= 3 && k <= 7) tmp.multiply(headM);
        tmp.multiply(p.off); p.m.setMatrixAt(i, tmp);
      });
    },
    hide(i) { dummy.position.set(0, -80, 0); dummy.scale.setScalar(0.001); dummy.updateMatrix(); for (const p of chParts) p.m.setMatrixAt(i, dummy.matrix); },
    commit() { for (const p of chParts) p.m.instanceMatrix.needsUpdate = true; },
  };

  // ---- loose particles (dust, deleted-account sparkles, motes) ----
  W.partsMat = new THREE.MeshBasicMaterial({color: '#ffffff', fog: false});
  const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), W.partsMat, NPART);
  pm.frustumCulled = false; scene.add(pm);
  W.parts = {
    set(i, x, y, z, s, r = 0) { dummy.position.set(x, y, z); dummy.rotation.set(r, r * 1.3, r * 0.7); dummy.scale.setScalar(s); dummy.updateMatrix(); pm.setMatrixAt(i, dummy.matrix); },
    commit() { pm.instanceMatrix.needsUpdate = true; },
  };

  // ---- the update message in the sky ----
  const bt = canvasTex(1024, 560, () => {});
  W.banner = new THREE.Mesh(new THREE.PlaneGeometry(64, 35), new THREE.MeshBasicMaterial({map: bt, transparent: true, fog: false, depthWrite: false}));
  W.banner.visible = false; W.banner.renderOrder = -4; scene.add(W.banner);
  W.drawBanner = (p) => {   // p: 0..1 progress; redrawn only when the shown percent changes
    const pc = Math.floor(p * 100); if (bt.userData.pc === pc) return; bt.userData.pc = pc;
    const {ctx} = bt.userData; ctx.clearRect(0, 0, 1024, 560);
    ctx.fillStyle = 'rgba(24,18,48,0.86)'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.roundRect(20, 20, 984, 520, 60); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe03a'; ctx.font = `700 150px ${FONT}`; ctx.fillText('UPDATE', 512, 135);
    ctx.fillStyle = '#ffffff'; ctx.font = `600 74px ${FONT}`; ctx.fillText('deleting fake accounts...', 512, 270);
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.roundRect(110, 360, 804, 90, 45); ctx.fill();
    ctx.fillStyle = '#ff4a5a'; ctx.beginPath(); ctx.roundRect(110, 360, Math.max(90, 804 * p), 90, 45); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = `700 60px ${FONT}`; ctx.fillText(`${pc}%`, 512, 407);
    bt.needsUpdate = true;
  };

  buildFx(W);

  // ---- actors ----
  W.hero = makeAvatar(HERO); scene.add(W.hero.root);
  W.max = makeAvatar(MAXC); scene.add(W.max.root);
  W.people = PEOPLE.map(([x, z, ry, f, shirt, pants, hair, style, cap], i) => {
    const a = makeAvatar({name: `${f} friends`, skin: ['#f2c9a0', '#c98a5e', '#e9b98c', '#8a5a3c'][i % 4], shirt, pants, hair, accent: '#ffffff', stripe: i % 2 === 0, style, cap, eye: i % 3 ? null : '#3a6ea8', scale: pscale(f)});
    scene.add(a.root); return a;
  });
  W.bots = BOTS.map((_, i) => { const a = makeAvatar({name: `bot_${(4821 + i * 397) % 9000 + 1000}`, skin: '#c4c9d2', shirt: '#8a909c', pants: '#5e6470', hair: '#6e7480', accent: '#c4c9d2', cap: '#6e7480', style: 'leo'}); scene.add(a.root); return a; });
  return W;
}

function buildFx(W) {
  const bm = new THREE.MeshBasicMaterial({color: '#fff3b0', transparent: true, fog: false});
  W.bursts = [0, 1, 2].map((k) => {
    const burst = new THREE.Group(); W.scene.add(burst);
    const r = rng(55 + k);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(boxGeo(0.16, 0.16, 0.16), bm);
      const a = (i / 16) * Math.PI * 2;
      m.userData.v = [Math.cos(a) * (1.6 + r() * 1.6), 1.4 + r() * 2.6, Math.sin(a) * (1.6 + r() * 1.6)];
      burst.add(m);
    }
    burst.visible = false;
    return burst;
  });
  W.burstMat = bm;
  W.setBurst = (k, pos, dt, scale = 1, col = '#fff3b0') => {
    const burst = W.bursts[k];
    burst.visible = dt > 0 && dt < 0.5;
    if (!burst.visible) return;
    bm.color.set(col);
    burst.position.set(pos[0], pos[1], pos[2]);
    const u = dt / 0.5;
    burst.children.forEach((m) => {
      const v = m.userData.v;
      m.position.set(v[0] * dt * scale, v[1] * dt * scale - 4 * dt * dt * scale, v[2] * dt * scale);
      m.scale.setScalar((1 - u) * 1.7 * scale); m.rotation.set(dt * 7, dt * 5, 0);
    });
  };
}
