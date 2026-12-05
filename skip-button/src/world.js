// Builds everything once: a sunny toy town, the hero (with a beard that can grow), Leo (kid and grown-up),
// townspeople for the ice-cream line, a table (homework / broccoli), a mirror, a bench, the skip remote,
// a flip calendar for the montage, a sun and moon that can race across the sky, and Biscuit the dog.
import * as THREE from 'three';
import {box, boxGeo, edgeMat, canvasTex, rng, makeAvatar, INK, HAND, FONT} from './kit.js';
import {Sky} from 'three/examples/jsm/objects/Sky.js';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';

export const HERO = {name: '', skin: '#f2c9a0', shirt: '#ff9a1f', pants: '#2b3350', hair: '#1c1a20', accent: '#ffffff', stripe: true, style: 'sam', eye: '#5a3216', bubbleW: 2.4};
export const LEOC = {name: '', skin: '#c98a5e', shirt: '#3d7fe0', pants: '#2c3552', hair: '#2a1a12', accent: '#ffd23f', stripe: true, cap: '#e8483f', style: 'leo', bubbleW: 2.4};
export const TB = [-2.6, 0, 1.4];     // table (homework, then dinner)
export const IC = [4.2, 0, -2.2];     // ice-cream stand; the line runs toward +z
export const MR = [-0.6, 0, -3.6];    // mirror
export const BN = [1.6, 0, 4.2];      // bench
export const CAL = [1.5, 0, 0.2];     // flip calendar for the montage
export const NPART = 120;
export const NCH = 6;
export const LINE = (k) => [IC[0] + 0.1 * (k % 2), 0, IC[2] + 1.6 + k * 0.95];   // queue spots, front first
// townspeople: colours and style
const PEOPLE = [
  ['#e0483c', '#2c3552', '#4e2f1c', 'leo', '#2f5fd0'], ['#4fbf5a', '#3a3f55', '#e8c15a', 'sam'], ['#9a5fe0', '#2b3350', '#1c1a20', 'leo', '#ff6fa3'],
  ['#33c4c9', '#34405e', '#6b4226', 'sam'], ['#ffc233', '#2c3552', '#c94f2a', 'leo', '#e8483f'], ['#ff6fa3', '#3a3f55', '#2a1a12', 'sam'],
];
export const NPEOPLE = PEOPLE.length;

const inkMat = new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide});
function hull(mesh) { return mesh; }   // no ink outlines: lit, bevelled plastic instead
const ob = (g, w, h, d, c, x, y, z, o = {}) => hull(box(g, w, h, d, c, x, y, z, o), o.hs || 1.07);

export function buildWorld() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#cfeaff', 40, 220);
  const W = {scene};

  // ---- physical sky (Rayleigh / Mie), with a sun that can race round ----
  scene.fog = new THREE.FogExp2('#cfe3f5', 0.012);
  const sky = new Sky(); sky.scale.setScalar(400); scene.add(sky);
  const su = sky.material.uniforms; su.turbidity.value = 3.2; su.rayleigh.value = 1.4; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.85;
  // the physical sky is far brighter than the scene; tame it so it stays blue after tone mapping
  sky.material.fragmentShader = sky.material.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb *= 0.42;\n#include <tonemapping_fragment>');
  W.sky = sky; W.skyU = su;
  W.setSun = (elev, azim) => {   // degrees
    const v = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(azim));
    su.sunPosition.value.copy(v); return v;
  };
  // stars (only at night)
  const starMat = new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0, fog: false, depthWrite: false});
  const stars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), starMat, 220); const sr = rng(5), dm = new THREE.Object3D();
  for (let i = 0; i < 220; i++) { const a = sr() * Math.PI * 2, e = 0.12 + sr() * 1.3; dm.position.set(Math.cos(a) * Math.cos(e) * 300, Math.sin(e) * 300, Math.sin(a) * Math.cos(e) * 300); dm.scale.setScalar(0.6 + sr() * 1.1); dm.updateMatrix(); stars.setMatrixAt(i, dm.matrix); }
  stars.renderOrder = -9; scene.add(stars); W.starMat = starMat;
  const wheel = new THREE.Group(); scene.add(wheel); W.wheel = wheel;
  const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshBasicMaterial({color: '#eef0ff', fog: false})); moon.position.set(0, -250, -80); wheel.add(moon);
  W.moonBody = moon;
  // puffy clouds: clusters of soft white spheres
  const cloudMat = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.25, fog: false});
  const cr = rng(11); const clouds = new THREE.Group(); const sph = new THREE.IcosahedronGeometry(1, 3);
  for (let i = 0; i < 22; i++) {
    const g = new THREE.Group(), n = 5 + Math.floor(cr() * 6);
    for (let j = 0; j < n; j++) { const m = new THREE.Mesh(sph, cloudMat); const r = 3 + cr() * 4; m.scale.set(r * 1.3, r * 0.8, r); m.position.set((j - n / 2) * 4 + cr() * 2, r * 0.3 + cr() * 2, cr() * 5); g.add(m); }
    const a = cr() * Math.PI * 2, r = 110 + cr() * 120; g.position.set(Math.sin(a) * r, 55 + cr() * 35, Math.cos(a) * r); g.rotation.y = cr() * 3; clouds.add(g);
  }
  scene.add(clouds); W.clouds = clouds; W.cloudMat = cloudMat;

  // ---- lights: warm sun with soft shadows, sky fill ----
  const hemi = new THREE.HemisphereLight('#cfe6ff', '#6b8a4a', 0.35); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1dc', 3.2);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.035; sun.shadow.radius = 3;
  scene.add(sun); scene.add(sun.target);
  W.hemi = hemi; W.sun = sun;

  // ---- ground: painted grass texture (no studs: they shimmered) + real grass blades ----
  const gTex = canvasTex(1024, 1024, (ctx) => {
    const r = rng(77); ctx.fillStyle = '#5e9a3a'; ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 9000; i++) { const x = r() * 1024, y = r() * 1024, s = 2 + r() * 10; ctx.fillStyle = ['#4f8a30', '#6aa845', '#5a9638', '#77b34e', '#4a7f2c', '#8ab858'][Math.floor(r() * 6)]; ctx.globalAlpha = 0.35; ctx.fillRect(x, y, s, s * (0.5 + r())); }
    ctx.globalAlpha = 1;
  });
  gTex.wrapS = gTex.wrapT = THREE.RepeatWrapping; gTex.repeat.set(60, 60); gTex.anisotropy = 16; gTex.generateMipmaps = true; gTex.minFilter = THREE.LinearMipmapLinearFilter;
  const groundMat = new THREE.MeshStandardMaterial({color: '#ffffff', map: gTex, roughness: 0.95});
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  W.groundMat = groundMat;
  // grass blades, swaying in the wind (instanced), kept off the plaza
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.035, 0, 0, 0.035, 0, 0, 0, 0.32, 0.02], 3)); blade.computeVertexNormals();
  blade.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0.3, 0, 1, 0.3, 0, 1, 0.3], 3));
  W.grassTime = {value: 0};
  const grassMat = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide, vertexColors: false});
  grassMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = W.grassTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float sw = sin(uTime * 1.7 + wp.x * 0.6 + wp.z * 0.4) * 0.06 + sin(uTime * 3.1 + wp.x * 1.3) * 0.02;
      transformed.x += sw * position.y * 3.0; transformed.z += sw * position.y * 1.5;
      // blades right in front of the lens shrink away so they never wall off the shot
      vec3 gw = (modelMatrix * wp).xyz; transformed *= smoothstep(1.0, 2.2, distance(gw.xz, cameraPosition.xz));`);
  };
  const NG = 26000, grass = new THREE.InstancedMesh(blade, grassMat, NG); const gr = rng(31), col = new THREE.Color();
  let gi = 0;
  while (gi < NG) {
    const a = gr() * Math.PI * 2, r = Math.sqrt(gr()) * 22; const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (Math.hypot(x * 0.9, z) < 5.9) continue;
    dm.position.set(x, 0, z); dm.rotation.set((gr() - 0.5) * 0.4, gr() * 6.28, (gr() - 0.5) * 0.4); dm.scale.set(1, 0.6 + gr() * 0.9, 1); dm.updateMatrix(); grass.setMatrixAt(gi, dm.matrix);
    grass.setColorAt(gi, col.set(['#4f8a30', '#6aa845', '#5a9638', '#7cba52', '#8fc060'][Math.floor(gr() * 5)]).multiplyScalar(0.8 + gr() * 0.3)); gi++;
  }
  grass.receiveShadow = true; grass.frustumCulled = false; scene.add(grass);

  const dr = rng(3);
  const stone = ['#cfc6b4', '#c2b9a6', '#d8d0bf', '#bdb3a0'];
  for (let x = -5; x <= 6; x++) for (let z = -5; z <= 5; z++) if (Math.hypot(x * 0.9, z) < 5.6) box(scene, 0.96, 0.08, 0.96, stone[Math.floor(dr() * 4)], x * 1.0, 0.04, z * 1.0, {cast: false});
  // a stone rim round the plaza
  for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; box(scene, 0.62, 0.16, 0.3, stone[i % 4], Math.sin(a) * 6.2 / 0.9, 0.08, Math.cos(a) * 6.2, {rot: [0, a, 0]}); }

  // ---- houses and trees ----
  const HOUSES = [[-9, -10, '#ef6f6c', '#3d5a80'], [-1, -12.5, '#ffd166', '#c94f2a'], [7.5, -10.5, '#7fc8f8', '#d1495b'], [12.5, -2, '#b8e986', '#3d5a80'], [-12.5, -1.5, '#c9a0ff', '#2a9d8f'],
    [-11, 8.5, '#ffd166', '#3d5a80'], [11.5, 8, '#ef6f6c', '#2a9d8f'], [-4.5, 13, '#7fc8f8', '#c94f2a'], [5, 13.5, '#c9a0ff', '#d1495b']];
  const glassMat = new THREE.MeshStandardMaterial({color: '#9cc4e0', roughness: 0.06, metalness: 0.1, envMapIntensity: 1.6});
  for (const [x, z, wall, roof] of HOUSES) {
    const g = new THREE.Group();
    box(g, 4, 3, 4, wall, 0, 1.5, 0);
    box(g, 4.7, 0.6, 4.7, roof, 0, 3.3, 0); box(g, 3.5, 0.6, 3.5, roof, 0, 3.9, 0); box(g, 2.2, 0.6, 2.2, roof, 0, 4.5, 0);
    box(g, 0.6, 1.3, 0.6, '#8d5b4c', 1.2, 4.3, -0.8);
    box(g, 0.95, 1.7, 0.12, '#7a4b2a', 0, 0.85, 2.03); box(g, 0.14, 0.14, 0.08, '#ffd23f', 0.28, 0.85, 2.12, {cast: false});
    for (const sx of [-1.25, 1.25]) { box(g, 0.95, 0.95, 0.1, '#ffffff', sx, 1.95, 2.02); box(g, 0.72, 0.72, 0.06, null, sx, 1.95, 2.07, {cast: false, mat: glassMat}); box(g, 0.06, 0.72, 0.08, '#ffffff', sx, 1.95, 2.09, {cast: false}); box(g, 0.72, 0.06, 0.08, '#ffffff', sx, 1.95, 2.09, {cast: false}); box(g, 1.05, 0.1, 0.24, '#ffffff', sx, 1.43, 2.08); }
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z); scene.add(g);
  }
  W.occluders = [];
  const TREES = [[-6.5, -6], [6, -6.5], [9, 3.5], [-8.5, 3], [-7.5, 10], [8, 11], [0, 9.5], [-14, -8], [14.5, -9], [15, 4], [-15.5, 6], [-3.5, -16], [4, -17], [18, -3], [-19, -2]];
  const leafG = new THREE.IcosahedronGeometry(1, 1); const tr = rng(19);
  const leafMats = ['#3f8f3a', '#4ea444', '#5cb34e', '#367f33'].map((c) => new THREE.MeshStandardMaterial({color: c, roughness: 0.85, flatShading: true}));
  const barkMat = new THREE.MeshStandardMaterial({color: '#7a5434', roughness: 0.9});
  TREES.forEach(([x, z], i) => {
    const g = new THREE.Group(); const s = 0.9 + (i % 3) * 0.2;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 3.0, 8), barkMat); trunk.position.y = 1.5; trunk.castShadow = trunk.receiveShadow = true; g.add(trunk);
    for (let k = 0; k < 9; k++) { const m = new THREE.Mesh(leafG, leafMats[k % 4]); const r = 0.9 + tr() * 0.8; m.scale.set(r, r * 0.85, r); m.position.set((tr() - 0.5) * 2.2, 3.3 + tr() * 1.8, (tr() - 0.5) * 2.2); m.rotation.set(tr() * 3, tr() * 3, 0); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.scale.setScalar(s); g.position.set(x, 0, z); scene.add(g); W.occluders.push({g, x, z, r: 2.4 * s});
  });
  // bushes round the plaza
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2 + 0.2, r = 7.4 + (i % 3) * 0.6; const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (Math.abs(x - 4.2) < 2.5 && z > -3 && z < 9) continue;   // keep the ice-cream line clear
    const g = new THREE.Group(); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(leafG, leafMats[(i + k) % 4]); const s = 0.45 + tr() * 0.35; m.scale.set(s, s * 0.8, s); m.position.set((tr() - 0.5) * 0.9, s * 0.6, (tr() - 0.5) * 0.9); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.position.set(x, 0, z); scene.add(g); W.occluders.push({g, x, z, r: 2.0});
  }
  const FL = ['#ff6fa3', '#ffd23f', '#ffffff', '#ff8a3a', '#b98cff'];
  for (let i = 0; i < 60; i++) {
    const a = dr() * Math.PI * 2, r = 6.2 + dr() * 10; const x = Math.sin(a) * r, z = Math.cos(a) * r;
    box(scene, 0.08, 0.36, 0.08, '#3f9c4a', x, 0.18, z, {cast: false}); box(scene, 0.26, 0.16, 0.26, FL[i % 5], x, 0.42, z); box(scene, 0.12, 0.07, 0.12, '#ffd23f', x, 0.52, z, {cast: false});
  }

  // ---- the table: homework pile, then a dinner plate with a broccoli "tree" ----
  const table = new THREE.Group(); table.position.set(TB[0], 0, TB[2]); scene.add(table);
  ob(table, 1.7, 0.12, 1.0, '#c98a4b', 0, 1.12, 0);
  for (const [x, z] of [[-0.75, -0.4], [0.75, -0.4], [-0.75, 0.4], [0.75, 0.4]]) ob(table, 0.1, 1.08, 0.1, '#a86e37', x, 0.54, z);
  const stool = new THREE.Group(); stool.position.set(TB[0], 0, TB[2] + 0.95); scene.add(stool);
  ob(stool, 0.62, 0.1, 0.62, '#e0483c', 0, 0.58, 0); for (const [x, z] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) ob(stool, 0.07, 0.54, 0.07, '#a83a30', x, 0.27, z);
  // homework: a tower of sheets that can fly away one by one
  const paperMat = edgeMat('#fbfbf4'); W.papers = [];
  const pr = rng(21);
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(boxGeo(0.62, 0.05, 0.46), paperMat); m.castShadow = true;
    m.userData.base = [-0.5 + (pr() - 0.5) * 0.06, 1.21 + i * 0.075, -0.05 + (pr() - 0.5) * 0.06, (pr() - 0.5) * 0.3];
    m.userData.v = [(pr() - 0.5) * 6, 3 + pr() * 5, (pr() - 0.5) * 6, pr() * 10];
    table.add(m); W.papers.push(m);
  }
  // a finished sheet with a big A+
  const aplus = canvasTex(256, 192, (ctx) => {
    ctx.fillStyle = '#fbfbf4'; ctx.fillRect(0, 0, 256, 192); ctx.strokeStyle = '#9fc4e8'; ctx.lineWidth = 4;
    for (let y = 40; y < 192; y += 26) { ctx.beginPath(); ctx.moveTo(10, y); ctx.lineTo(246, y); ctx.stroke(); }
    ctx.fillStyle = '#e8342c'; ctx.font = `110px ${HAND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('A+', 140, 100);
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.46), new THREE.MeshBasicMaterial({map: aplus}));
  sheet.rotation.x = -Math.PI / 2; sheet.position.set(0.25, 1.185, 0.05); table.add(sheet); W.sheet = sheet;
  const pencil = new THREE.Group(); table.add(pencil); W.pencil = pencil;
  ob(pencil, 0.05, 0.05, 0.42, '#ffd23f', 0, 0, 0); ob(pencil, 0.05, 0.05, 0.08, '#ff9fb0', 0, 0, -0.24); ob(pencil, 0.03, 0.03, 0.06, '#3a2f36', 0, 0, 0.24);
  // plate + broccoli
  const plate = new THREE.Group(); plate.position.set(0.15, 1.18, 0.12); table.add(plate); W.plate = plate;
  ob(plate, 0.62, 0.05, 0.62, '#ffffff', 0, 0, 0);
  const broc = new THREE.Group(); plate.add(broc); W.broc = broc;
  ob(broc, 0.12, 0.42, 0.12, '#9bd36a', 0, 0.23, 0);
  const florets = [];
  const bumpGeo = new THREE.IcosahedronGeometry(1, 1);
  const bumpMats = ['#2c7a33', '#3a9445', '#47a64f'].map((c) => new THREE.MeshStandardMaterial({color: c, roughness: 0.85, flatShading: true}));
  for (const [x, y, z, s] of [[0, 0.5, 0, 0.3], [0.13, 0.44, 0.06, 0.22], [-0.13, 0.45, -0.04, 0.22], [0.04, 0.42, -0.14, 0.2], [-0.05, 0.62, 0.05, 0.2], [0.08, 0.6, -0.06, 0.18]]) {
    // a floret: a lumpy cluster of little green bumps
    const f = new THREE.Group(); f.position.set(x, y, z); broc.add(f);
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4, r = j ? s * 0.32 : 0, m = new THREE.Mesh(bumpGeo, bumpMats[(j + florets.length) % 3]);
      m.position.set(Math.cos(a) * r, (j ? -0.05 : 0.04) * s + 0.04 * s * Math.sin(j * 3.1), Math.sin(a) * r); m.scale.setScalar(s * (j ? 0.3 : 0.38));
      m.castShadow = m.receiveShadow = true; f.add(m);
    }
    florets.push(f);
  }
  W.florets = florets;
  // ---- ice-cream stand ----
  const stand = new THREE.Group(); stand.position.set(IC[0], 0, IC[2]); scene.add(stand);
  ob(stand, 2.4, 1.1, 1.0, '#ffffff', 0, 0.55, 0); ob(stand, 2.5, 0.14, 1.1, '#ff6fa3', 0, 1.15, 0);
  for (const x of [-1.1, 1.1]) ob(stand, 0.1, 1.5, 0.1, '#ff6fa3', x, 1.9, 0.4);
  for (let i = 0; i < 6; i++) ob(stand, 0.44, 0.3, 1.3, i % 2 ? '#ffffff' : '#ff6fa3', -1.1 + i * 0.44, 2.75, 0.1, {rot: [-0.25, 0, 0]});
  const cone = new THREE.Group(); ob(cone, 0.4, 0.4, 0.4, '#ff9fc4', 0, 2.9, -0.3); ob(cone, 0.22, 0.5, 0.22, '#e0a458', 0, 2.5, -0.3); stand.add(cone); cone.position.x = 0;
  const signTex = canvasTex(512, 160, (ctx) => { ctx.fillStyle = '#fff6e0'; ctx.fillRect(0, 0, 512, 160); ctx.fillStyle = '#e8342c'; ctx.font = `92px ${HAND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ICE CREAM', 256, 84); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.56), new THREE.MeshBasicMaterial({map: signTex})); sign.position.set(0, 0.62, 0.51); stand.add(sign);
  // a cone the hero can hold
  const myCone = new THREE.Group(); ob(myCone, 0.16, 0.26, 0.16, '#e0a458', 0, 0, 0); ob(myCone, 0.24, 0.22, 0.24, '#ff9fc4', 0, 0.22, 0); ob(myCone, 0.08, 0.08, 0.08, '#e8342c', 0, 0.37, 0);
  W.myCone = myCone;
  // ---- mirror ----
  const mirror = new THREE.Group(); mirror.position.set(MR[0], 0, MR[2]); scene.add(mirror);
  ob(mirror, 1.7, 0.12, 0.2, '#b07a3a', 0, 3.0, 0); ob(mirror, 1.7, 0.12, 0.2, '#b07a3a', 0, 0.1, 0); ob(mirror, 0.12, 3.02, 0.2, '#b07a3a', -0.8, 1.55, 0); ob(mirror, 0.12, 3.02, 0.2, '#b07a3a', 0.8, 1.55, 0);
  ob(mirror, 0.5, 0.06, 0.6, '#8a5a2a', -0.6, 0.03, -0.25); ob(mirror, 0.5, 0.06, 0.6, '#8a5a2a', 0.6, 0.03, -0.25);
  const glass = new Reflector(new THREE.PlaneGeometry(1.5, 2.8), {textureWidth: 720, textureHeight: 1344, color: '#eef2f5', clipBias: 0.003});
  glass.position.set(0, 1.55, 0.02); mirror.add(glass); W.glass = glass;
  ob(mirror, 1.5, 2.8, 0.06, '#8a6a4a', 0, 1.55, -0.05);
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 1.2), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false}));
  glint.position.set(0.45, 2.1, 0.03); glint.rotation.z = -0.5; mirror.add(glint);
  W.mirror = mirror;
  // ---- bench ----
  const bench = new THREE.Group(); bench.position.set(BN[0], 0, BN[2]); bench.rotation.y = Math.PI; scene.add(bench);
  ob(bench, 2.2, 0.12, 0.6, '#b07a3a', 0, 0.6, 0); ob(bench, 2.2, 0.5, 0.1, '#b07a3a', 0, 1.05, -0.28);
  for (const x of [-0.95, 0.95]) ob(bench, 0.12, 0.6, 0.5, '#6b4a2a', x, 0.3, 0);
  // ---- flip calendar for the montage ----
  const cal = new THREE.Group(); cal.position.set(CAL[0], 0, CAL[2]); scene.add(cal); W.cal = cal;
  ob(cal, 0.08, 1.6, 0.08, '#6b4a2a', -0.5, 0.8, 0); ob(cal, 0.08, 1.6, 0.08, '#6b4a2a', 0.5, 0.8, 0);
  ob(cal, 1.25, 0.25, 0.14, '#e8342c', 0, 2.55, 0);
  const pages = ['SCHOOL', 'CHORES', 'BEDTIME', 'MONDAY', 'FEB'].map((w, i) => canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#fffdf5'; ctx.fillRect(0, 0, 256, 256); ctx.fillStyle = INK; ctx.font = `${w.length > 5 ? 58 : 84}px ${HAND}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(w, 128, 120);
    ctx.strokeStyle = '#e8342c'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(40, 200); ctx.lineTo(216, 60); ctx.stroke();
  }));
  W.calPages = pages;
  const pageMat = new THREE.MeshBasicMaterial({map: pages[0]});
  const page = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), pageMat); page.position.set(0, 1.86, 0.06); cal.add(page); W.calPageMat = pageMat;
  const flipMat = new THREE.MeshBasicMaterial({map: pages[0], side: THREE.DoubleSide});
  const flipPivot = new THREE.Group(); flipPivot.position.set(0, 2.44, 0.07); cal.add(flipPivot);
  const flip = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), flipMat); flip.position.set(0, -0.58, 0); flipPivot.add(flip);
  W.calFlip = flipPivot; W.calFlipMat = flipMat;

  // ---- chickens (a few, wandering) ----
  const CP = [
    [0.56, 0.46, 0.7, 0, 0.45, 0, '#fdfdf6'], [0.64, 0.26, 0.42, 0, 0.47, -0.03, '#ecece0'], [0.3, 0.3, 0.16, 0, 0.68, -0.4, '#fdfdf6'],
    [0.34, 0.34, 0.34, 0, 0.84, 0.3, '#fdfdf6'], [0.1, 0.14, 0.24, 0, 1.07, 0.3, '#e8342c'], [0.16, 0.1, 0.14, 0, 0.8, 0.52, '#ffb020'],
    [0.1, 0.12, 0.06, 0, 0.69, 0.49, '#e8342c'], [0.36, 0.06, 0.06, 0, 0.92, 0.48, '#1c1a20'],
    [0.08, 0.24, 0.08, -0.13, 0.12, 0, '#ff9a1f'], [0.08, 0.24, 0.08, 0.13, 0.12, 0, '#ff9a1f'],
  ];
  const chParts = CP.map(([w, h, d, x, y, z, c]) => {
    const m = new THREE.InstancedMesh(boxGeo(w, h, d), edgeMat(c), NCH); m.castShadow = true; m.frustumCulled = false; scene.add(m);
    return {m, off: new THREE.Matrix4().makeTranslation(x, y, z)};
  });
  const dummy = new THREE.Object3D(), tmp = new THREE.Matrix4(), headM = new THREE.Matrix4(), hq = new THREE.Matrix4(), hb = new THREE.Matrix4();
  W.ch = {
    set(i, x, y, z, ry = 0, peck = 0, s = 1) {
      dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.setScalar(s); dummy.updateMatrix();
      headM.makeTranslation(0, 0.66, 0.2).multiply(hq.makeRotationX(peck)).multiply(hb.makeTranslation(0, -0.66, -0.2));
      chParts.forEach((p, k) => { tmp.copy(dummy.matrix); if (k >= 3 && k <= 7) tmp.multiply(headM); tmp.multiply(p.off); p.m.setMatrixAt(i, tmp); });
    },
    hide(i) { dummy.position.set(0, -80, 0); dummy.scale.setScalar(0.001); dummy.updateMatrix(); for (const p of chParts) p.m.setMatrixAt(i, dummy.matrix); },
    commit() { for (const p of chParts) p.m.instanceMatrix.needsUpdate = true; },
  };
  // ---- particles ----
  W.partsMat = new THREE.MeshBasicMaterial({color: '#ffffff', fog: false});
  const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), W.partsMat, NPART); pm.frustumCulled = false; scene.add(pm);
  W.parts = {
    set(i, x, y, z, s, r = 0) { dummy.position.set(x, y, z); dummy.rotation.set(r, r * 1.3, r * 0.7); dummy.scale.setScalar(s); dummy.updateMatrix(); pm.setMatrixAt(i, dummy.matrix); },
    commit() { pm.instanceMatrix.needsUpdate = true; },
  };
  buildFx(W);
  // reflections / sky light: a copy of the sky (plus a grass-green floor) rendered into an environment map
  const envScene = new THREE.Scene(); const esky = new Sky(); esky.scale.setScalar(100); envScene.add(esky);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 24), new THREE.MeshBasicMaterial({color: '#3a4630'})); floor.rotation.x = -Math.PI / 2; floor.position.y = -2; envScene.add(floor);
  const envCache = new Map(); let pmrem = null;
  W.envFor = (renderer, elev, azim, turb, ray) => {
    const key = [Math.round(elev / 4), Math.round(azim / 20), Math.round(turb), Math.round(ray * 2)].join('_');
    if (envCache.has(key)) return envCache.get(key);
    if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
    const u = esky.material.uniforms; u.turbidity.value = turb; u.rayleigh.value = ray; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.85;
    u.sunPosition.value.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - Math.round(elev / 4) * 4), THREE.MathUtils.degToRad(azim));
    floor.material.color.set(elev > 0 ? '#3a4630' : '#0c1410');
    const rt = pmrem.fromScene(envScene, 0, 0.1, 200); envCache.set(key, rt.texture); return rt.texture;
  };

  // ---- actors ----
  W.hero = makeAvatar(HERO); scene.add(W.hero.root); addBeard(W.hero);
  W.refl = makeAvatar(HERO); scene.add(W.refl.root); addBeard(W.refl);       // the hero's reflection in the mirror
  W.leo = makeAvatar(LEOC); scene.add(W.leo.root); addGrownUp(W.leo);
  W.people = PEOPLE.map(([shirt, pants, hair, style, cap], i) => {
    const a = makeAvatar({name: '', skin: ['#f2c9a0', '#c98a5e', '#e9b98c', '#8a5a3c'][i % 4], shirt, pants, hair, accent: '#ffffff', stripe: i % 2 === 0, style, cap, eye: i % 3 ? null : '#3a6ea8', scale: 0.92 + (i % 3) * 0.06});
    scene.add(a.root); return a;
  });
  W.remoteHand = makeRemote(); W.hero.armR.add(W.remoteHand.g); W.remoteHand.g.position.set(0, -0.84, 0.1); W.remoteHand.g.rotation.set(Math.PI / 2, Math.PI, 0);
  W.remote = makeRemote(); scene.add(W.remote.g);
  W.hero.armL.add(myCone); myCone.position.set(0, -0.86, 0.12);
  W.dog = makeDog(); scene.add(W.dog.root);
  return W;
}

// ---- the beard: a grey-white block that grows down from the chin; hair can turn grey ----
function addBeard(a) {
  const beard = new THREE.Group(); a.head.add(beard); beard.position.set(0, 0.16, 0.2);
  const bm = edgeMat('#f2f2ee', true); a.mats.push(bm);
  const core = new THREE.Mesh(boxGeo(0.62, 1, 0.24), bm); core.castShadow = true; core.position.y = -0.5; beard.add(core);
  const ink = new THREE.Mesh(core.geometry, inkMat); ink.scale.setScalar(1.05); core.add(ink);
  const tip = new THREE.Mesh(boxGeo(0.36, 0.18, 0.2), bm); tip.position.y = -1.06; beard.add(tip);
  const mous = new THREE.Mesh(boxGeo(0.5, 0.1, 0.08), bm); mous.position.set(0, 0.06, 0.12); beard.add(mous);
  a.beard = beard; a.beardCore = core; a.beardTip = tip; a.beardMat = bm;
  a.hairMat = a.mats[3]; a.hairCol0 = a.hairMat.color.clone();
  a.setBeard = (len, grey = 0) => {      // len: 0 none .. ~2 (to the knees for a standing adult)
    beard.visible = len > 0.02;
    core.scale.y = Math.max(0.001, len); core.position.y = -len / 2; tip.position.y = -len - 0.06; tip.visible = len > 0.3;
    a.hairMat.color.copy(a.hairCol0).lerp(new THREE.Color('#d8d8d2'), grey);
  };
  a.setBeard(0);
}
// grown-up Leo: a tie, a briefcase and a moustache
function addGrownUp(a) {
  const tie = new THREE.Group(); a.torso.add(tie); tie.position.set(0, 0.62, 0.22);
  const tm = edgeMat('#e8342c', true); a.mats.push(tm);
  const k = new THREE.Mesh(boxGeo(0.14, 0.12, 0.05), tm); tie.add(k);
  const b = new THREE.Mesh(boxGeo(0.16, 0.5, 0.04), tm); b.position.y = -0.3; tie.add(b);
  const col = new THREE.Mesh(boxGeo(0.5, 0.1, 0.04), edgeMat('#ffffff')); col.position.y = 0.07; col.position.z = -0.01; tie.add(col);
  const case_ = new THREE.Group(); a.armL.add(case_); case_.position.set(0, -0.98, 0);
  const cm = edgeMat('#6b3a1e', true); a.mats.push(cm);
  const cb = new THREE.Mesh(boxGeo(0.16, 0.5, 0.7), cm); cb.castShadow = true; case_.add(cb); hull(cb, 1.05);
  const hd = new THREE.Mesh(boxGeo(0.06, 0.08, 0.24), edgeMat('#3a2010')); hd.position.y = 0.3; case_.add(hd);
  const mo = new THREE.Mesh(boxGeo(0.4, 0.09, 0.06), edgeMat('#2a1a12')); mo.position.set(0, 0.2, 0.33); a.head.add(mo);
  a.grown = (on) => { tie.visible = on; case_.visible = on; mo.visible = on; };
  a.grown(false);
}
// the remote: a chunky black brick with a big glowing SKIP button, a small REWIND button and a screen
function makeRemote() {
  const g = new THREE.Group(); g.scale.setScalar(0.5);
  ob(g, 0.5, 0.18, 1.1, '#2a2a33', 0, 0, 0);
  const skipMat = new THREE.MeshBasicMaterial({color: '#ff3b4a'});
  const skip = new THREE.Mesh(boxGeo(0.32, 0.1, 0.32), skipMat); skip.position.set(0, 0.12, 0.18); g.add(skip); hull(skip, 1.1);
  const iconTex = canvasTex(128, 128, (ctx) => { ctx.fillStyle = '#ffffff'; for (const x of [22, 58]) { ctx.beginPath(); ctx.moveTo(x, 28); ctx.lineTo(x + 40, 64); ctx.lineTo(x, 100); ctx.fill(); } ctx.fillRect(98, 28, 12, 72); });
  const icon = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshBasicMaterial({map: iconTex, transparent: true})); icon.rotation.set(-Math.PI / 2, 0, Math.PI); icon.position.set(0, 0.176, 0.18); g.add(icon);
  const rewMat = new THREE.MeshBasicMaterial({color: '#3b8bff'});
  const rew = new THREE.Mesh(boxGeo(0.18, 0.08, 0.14), rewMat); rew.position.set(-0.11, 0.11, -0.12); g.add(rew);
  ob(g, 0.14, 0.08, 0.14, '#55556a', 0.12, 0.11, -0.12);
  const scrTex = canvasTex(256, 128, () => {});
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshBasicMaterial({map: scrTex})); scr.rotation.set(-Math.PI / 2, 0, Math.PI); scr.position.set(0, 0.092, -0.38); g.add(scr);
  const glowMat = new THREE.MeshBasicMaterial({color: '#ff6a7a', transparent: true, opacity: 0, depthWrite: false, fog: false});
  const glow = new THREE.Mesh(boxGeo(0.6, 0.6, 0.6), glowMat); glow.position.set(0, 0.12, 0.18); g.add(glow);
  const drawScreen = (txt, col = '#7dff9a') => {
    const key = txt + col; if (scrTex.userData.k === key) return; scrTex.userData.k = key;
    const {ctx} = scrTex.userData; ctx.fillStyle = '#0d1a14'; ctx.fillRect(0, 0, 256, 128); ctx.fillStyle = col; ctx.font = `700 ${txt.length > 8 ? 40 : 56}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    txt.split('|').forEach((l, i, arr) => ctx.fillText(l, 128, 64 + (i - (arr.length - 1) / 2) * 50)); scrTex.needsUpdate = true;
  };
  drawScreen('SKIP');
  return {g, skip, skipMat, rew, rewMat, glow, glowMat, drawScreen,
    press(k) { skip.position.y = 0.12 - 0.05 * k; glowMat.opacity = 0.5 * k; skipMat.color.set(k > 0.3 ? '#ff7a86' : '#ff3b4a'); },
    pressRew(k) { rew.position.y = 0.11 - 0.04 * k; rewMat.color.set(k > 0.3 ? '#8ac0ff' : '#3b8bff'); }};
}
// Biscuit: a blocky golden dog with a wagging tail; can be a grandpa (white muzzle beard, glasses, tiny cane)
function makeDog() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const fur = '#e0a458', dark = '#b5762e';
  ob(body, 0.5, 0.42, 0.9, fur, 0, 0.55, 0);
  const legs = [];
  for (const [x, z] of [[-0.16, 0.3], [0.16, 0.3], [-0.16, -0.3], [0.16, -0.3]]) { const l = new THREE.Group(); l.position.set(x, 0.4, z); body.add(l); ob(l, 0.14, 0.4, 0.14, fur, 0, -0.2, 0); ob(l, 0.16, 0.08, 0.2, '#fff0d8', 0, -0.37, 0.02); legs.push(l); }
  const tail = new THREE.Group(); tail.position.set(0, 0.68, -0.44); body.add(tail); ob(tail, 0.1, 0.1, 0.36, dark, 0, 0.08, -0.16, {rot: [0.6, 0, 0]});
  const head = new THREE.Group(); head.position.set(0, 0.82, 0.48); body.add(head);
  ob(head, 0.46, 0.42, 0.44, fur, 0, 0.08, 0);
  ob(head, 0.28, 0.2, 0.26, '#fff0d8', 0, -0.02, 0.3);
  ob(head, 0.1, 0.08, 0.06, '#1c1a20', 0, 0.06, 0.44);
  for (const x of [-0.27, 0.27]) ob(head, 0.1, 0.34, 0.22, dark, x, 0.05, -0.04);
  const eyes = []; for (const x of [-0.11, 0.11]) { const e = box(head, 0.08, 0.1, 0.03, '#1c1a20', x, 0.18, 0.225); eyes.push(e); }
  const tongue = box(head, 0.1, 0.04, 0.14, '#ff6f8a', 0, -0.13, 0.34);
  // grandpa bits
  const old = new THREE.Group(); head.add(old);
  ob(old, 0.3, 0.42, 0.14, '#f4f4ef', 0, -0.3, 0.36); ob(old, 0.5, 0.1, 0.18, '#f4f4ef', 0, 0.36, 0.1);
  for (const x of [-0.11, 0.11]) { ob(old, 0.15, 0.13, 0.03, '#1c1a20', x, 0.18, 0.25); box(old, 0.1, 0.08, 0.02, '#cfe8ff', x, 0.18, 0.265); }
  box(old, 0.06, 0.03, 0.03, '#1c1a20', 0, 0.2, 0.26);
  const cane = new THREE.Group(); root.add(cane); cane.position.set(0.32, 0, 0.42); ob(cane, 0.06, 0.62, 0.06, '#8a5a2a', 0, 0.31, 0); ob(cane, 0.18, 0.06, 0.06, '#8a5a2a', -0.06, 0.62, 0);
  const d = {root, body, head, tail, legs, tongue, old, cane,
    reset() { root.visible = false; root.scale.setScalar(0.9); root.rotation.set(0, 0, 0); body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); tail.rotation.set(0, 0, 0); legs.forEach((l) => l.rotation.set(0, 0, 0)); tongue.visible = true; old.visible = false; cane.visible = false; },
    wag(t, k = 1) { tail.rotation.y = Math.sin(t * 22) * 0.6 * k; body.position.y = Math.abs(Math.sin(t * 11)) * 0.02 * k; },
    walk(t, k = 1) { const p = t * 12; legs.forEach((l, i) => { l.rotation.x = Math.sin(p + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI : 0)) * 0.6 * k; }); body.position.y = Math.abs(Math.cos(p)) * 0.04 * k; },
  };
  d.reset(); return d;
}

function buildFx(W) {
  const bm = new THREE.MeshBasicMaterial({color: '#fff3b0', transparent: true, fog: false});
  W.bursts = [0, 1, 2].map((k) => {
    const burst = new THREE.Group(); W.scene.add(burst);
    const r = rng(55 + k);
    for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(boxGeo(0.16, 0.16, 0.16), bm); const a = (i / 16) * Math.PI * 2; m.userData.v = [Math.cos(a) * (1.6 + r() * 1.6), 1.4 + r() * 2.6, Math.sin(a) * (1.6 + r() * 1.6)]; burst.add(m); }
    burst.visible = false; return burst;
  });
  W.setBurst = (k, pos, dt, scale = 1, col = '#fff3b0') => {
    const burst = W.bursts[k]; burst.visible = dt > 0 && dt < 0.5; if (!burst.visible) return;
    bm.color.set(col); burst.position.set(pos[0], pos[1], pos[2]); const u = dt / 0.5;
    burst.children.forEach((m) => { const v = m.userData.v; m.position.set(v[0] * dt * scale, v[1] * dt * scale - 4 * dt * dt * scale, v[2] * dt * scale); m.scale.setScalar((1 - u) * 1.7 * scale); m.rotation.set(dt * 7, dt * 5, 0); });
  };
}
