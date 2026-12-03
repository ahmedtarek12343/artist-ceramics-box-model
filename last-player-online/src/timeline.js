// Everything that changes over time: camera, actors, light. Driven only by t (seconds).
import * as THREE from 'three';
import {clamp, lerp, sat, smooth, ease, outBack} from './kit.js';
import {GY, ROOF_Y} from './world.js';

// shot boundaries, taken from the real sentence ends in sentence_times.json
export const CUTS = {
  s1: 0, s1b: 2.38, s2: 4.4, s3: 8.65, s4: 13.55, s5: 17.55, s6: 21.6, s7a: 24.85, s7b: 28.9,
  s8a: 33.55, s8b: 37.25, s9a: 41.05, s9b: 42.45, s10: 44.45, s11: 48.75, end: 50.4,
};
// cuts that change location or time get a short cream dip
export const DIPS = [4.4, 8.65, 24.85, 28.9, 33.55, 37.25, 41.05];

export const EV = {
  place: 12.78, hello: 14.05, delete: [26.25, 27.15, 28.05], tlStart: 29.1, tlEnd: 33.15,
  leoTag: 35.33, vanish: 39.9, lastBlock: 43.72, turn: 44.75, typeStart: 46.0, typeEnd: 47.15,
};

const MOODS = {
  dead: {top: '#66727f', bot: '#b4b6b8', fog: '#a7aaae', near: 16, far: 70, sun: '#e4e9f2', sunI: 1.5, hs: '#c4cdd9', hg: '#6b6660', hI: 1.25, ground: '#8b877f', cloud: '#c9ccd0'},
  alive: {top: '#3f86dc', bot: '#ffd9a6', fog: '#f1dcc0', near: 34, far: 150, sun: '#ffe6bd', sunI: 2.5, hs: '#cfe2ff', hg: '#8a7a58', hI: 1.25, ground: '#9a9488', cloud: '#fff4e4'},
  night: {top: '#1c2a55', bot: '#56679a', fog: '#4c5c8c', near: 30, far: 140, sun: '#9db4ff', sunI: 0.9, hs: '#7f93d0', hg: '#3a3f5c', hI: 0.95, ground: '#7c7c88', cloud: '#8f9cc8'},
  flash: {top: '#ffb054', bot: '#fff0cc', fog: '#ffe6bd', near: 30, far: 130, sun: '#fff1cf', sunI: 3.0, hs: '#ffe9c4', hg: '#b08a50', hI: 1.4, ground: '#b9a888', cloud: '#fff8ea'},
  tease: {top: '#2a2250', bot: '#ff9658', fog: '#c58464', near: 30, far: 150, sun: '#ffae78', sunI: 0.9, hs: '#8a78c0', hg: '#3a3048', hI: 0.75, ground: '#6f6a70', cloud: '#ffb089'},
  gold: {top: '#5a78d6', bot: '#ffbd86', fog: '#f6cfa6', near: 34, far: 150, sun: '#ffd49a', sunI: 2.9, hs: '#ffdcc0', hg: '#8f744e', hI: 1.2, ground: '#a39680', cloud: '#ffe2cc'},
};
const cA = new THREE.Color(), cB = new THREE.Color();
function mix(a, b, u, out) { return out.copy(cA.set(a)).lerp(cB.set(b), u); }
function setMood(W, A, B = A, u = 0, focus = [0, 0, 0]) {
  const a = MOODS[A], b = MOODS[B];
  mix(a.top, b.top, u, W.skyMat.uniforms.top.value);
  mix(a.bot, b.bot, u, W.skyMat.uniforms.bot.value);
  mix(a.fog, b.fog, u, W.scene.fog.color);
  W.scene.fog.near = lerp(a.near, b.near, u); W.scene.fog.far = lerp(a.far, b.far, u);
  mix(a.sun, b.sun, u, W.sun.color); W.sun.intensity = lerp(a.sunI, b.sunI, u);
  mix(a.hs, b.hs, u, W.hemi.color); mix(a.hg, b.hg, u, W.hemi.groundColor); W.hemi.intensity = lerp(a.hI, b.hI, u);
  mix(a.ground, b.ground, u, W.groundMat.color);
  mix(a.cloud, b.cloud, u, W.cloudMat.color);
  W.sun.target.position.set(focus[0], focus[1], focus[2]);
  W.sun.position.set(focus[0] - 16, focus[1] + 30, focus[2] + 20);
  W.sun.target.updateMatrixWorld();
}

// monotone cubic time warp: camera reaches each key at its beat time, eases in and out
function warpU(T, t) {
  const n = T.length; if (t <= T[0]) return 0; if (t >= T[n - 1]) return 1;
  if (n === 2) return smooth((t - T[0]) / (T[1] - T[0]));
  const sec = []; for (let i = 0; i < n - 1; i++) sec.push((1 / (n - 1)) / (T[i + 1] - T[i]));
  const m = [0]; for (let i = 1; i < n - 1; i++) m.push(2 * sec[i - 1] * sec[i] / (sec[i - 1] + sec[i])); m.push(0);
  let i = 0; while (t > T[i + 1]) i++;
  const h = T[i + 1] - T[i], x = (t - T[i]) / h, x2 = x * x, x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * (i / (n - 1)) + (x3 - 2 * x2 + x) * h * m[i] + (-2 * x3 + 3 * x2) * ((i + 1) / (n - 1)) + (x3 - x2) * h * m[i + 1];
}
const curveCache = new Map();
function camPath(camera, id, keys, t) {
  if (!curveCache.has(id)) {
    curveCache.set(id, {
      P: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k.p)), false, 'catmullrom', 0.5),
      L: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k.l)), false, 'catmullrom', 0.5),
      T: keys.map((k) => k.t),
    });
  }
  const c = curveCache.get(id);
  const u = warpU(c.T, t);
  const p = c.P.getPoint(u), l = c.L.getPoint(u);
  camera.position.copy(p);
  camera.lookAt(l);
}

const place = (a, x, y, z, ry = 0) => { a.root.position.set(x, y, z); a.root.rotation.y = ry; };
const hide = (a) => { a.root.visible = false; };

// camera plan (see camera_plan.md)
const CAM = {
  s1b: [{t: 2.38, p: [1.0, 10.0, 7.8], l: [-2.4, 11.3, 0.6]}, {t: 4.4, p: [-0.2, 10.4, 5.8], l: [-2.5, 11.45, 0.6]}],
  s11: [{t: 48.75, p: [0.45, 10.9, 8.2], l: [0.2, 10.6, 2.5]}, {t: 50.4, p: [0.7, 11.3, 9.8], l: [0.2, 10.55, 2.5]}],
  s2: [{t: 4.4, p: [-45.6, 2.0, 10.6], l: [-47.8, 1.6, 6]}, {t: 6.3, p: [-43.4, 2.4, 12.0], l: [-45.4, 1.8, 5]}, {t: 8.65, p: [-39.0, 3.0, 13.4], l: [-41.6, 2.1, 3]}],
  s3: [{t: 8.65, p: [-5.0, 1.7, 19.5], l: [0, 5.2, 0]}, {t: 10.6, p: [-1.0, 5.5, 16.5], l: [0, 7.4, 0]}, {t: 13.2, p: [4.6, 12.0, 6.6], l: [-2.0, 10.4, 0.0]}],
  s4: [{t: 13.55, p: [-7.6, 1.0, 16.2], l: [-3.4, 5.0, 3]}, {t: 17.55, p: [-6.8, 1.6, 14.4], l: [-3.3, 5.2, 3]}],
  s5: [{t: 17.55, p: [8.4, 2.5, 14.6], l: [4.2, 1.5, 5.6]}, {t: 19.9, p: [6.0, 1.8, 11.0], l: [4.8, 1.4, 5.2]}, {t: 21.2, p: [5.3, 1.6, 9.7], l: [4.95, 1.38, 5.2]}],
  s6: [{t: 21.6, p: [4.9, 2.3, 12.0], l: [3.6, 2.0, 7.4]}, {t: 24.85, p: [4.3, 2.35, 10.9], l: [3.6, 2.25, 7.4]}],
  s7a: [{t: 24.85, p: [-133.5, 3.2, 13], l: [-131.5, 3.8, 0]}, {t: 26.4, p: [-130, 3.4, 13.5], l: [-130, 3.9, 0]}, {t: 27.3, p: [-121.5, 3.5, 13.5], l: [-121, 3.9, 0]}, {t: 28.2, p: [-112.6, 3.5, 13.5], l: [-112, 3.9, 0]}, {t: 28.9, p: [-111.2, 3.6, 13], l: [-111.6, 3.9, 0]}],
  s7b: [{t: 28.9, p: [10, 6.5, 25], l: [0, 7.6, 0]}, {t: 33.3, p: [5.2, 11.4, 13.5], l: [0, 9.0, 0.3]}],
  s8a: [{t: 33.55, p: [2.4, 11.2, 7.8], l: [-2.2, 11.3, 0.6]}, {t: 35.4, p: [0.2, 11.8, 5.4], l: [-2.45, 11.95, 0.6]}, {t: 37.25, p: [-0.5, 11.9, 4.7], l: [-2.5, 12.05, 0.6]}],
  s8b: [{t: 37.25, p: [3.8, 8.5, 10.8], l: [0, 7.2, 2.6]}, {t: 41.05, p: [1.4, 7.95, 7.9], l: [0, 7.15, 2.6]}],
  s9a: [{t: 41.05, p: [6.4, 2.2, 11.5], l: [2.8, 2.2, 4.3]}, {t: 42.45, p: [5.6, 5.6, 10.6], l: [2.7, 5.4, 4.3]}],
  s9b: [{t: 42.45, p: [4.3, 10.9, 8.7], l: [-0.2, 10.3, 1.0]}, {t: 44.45, p: [3.6, 10.8, 7.6], l: [-0.2, 10.3, 1.0]}],
  s10: [{t: 44.45, p: [3.7, 11.3, 3.7], l: [-2.4, 11.3, 0.6]}, {t: 46.2, p: [2.7, 11.1, 4.6], l: [-1.6, 11.0, 0.8]}, {t: 48.5, p: [2.1, 11.0, 4.3], l: [-1.5, 11.1, 0.8]}],
};

const LEO_POS = [-2.5, ROOF_Y + 0.9, 0.6], LEO_BACK = Math.PI + 0.2, LEO_FRONT = 1.36;
const LEO_END = [-1.5, ROOF_Y, 0.8];
const SEASONS = [null, ['#e08a2a', '#d9732a', '#c9582a', '#eaa23a'], ['#eef3f8', '#dfe8f2', '#f6f9fc', '#e6eef6'], ['#8fd97a', '#f7a8c8', '#7fd06a', '#ffc2d9']];
const GSEASON = [null, ['#b9aa4c', '#ad9d44', '#c4b556'], ['#eef3f8', '#e2eaf2', '#f6f9fc'], ['#7fd06a', '#74c860', '#8ad876']];
function setSeason(W, p) { // p in years, 0 = summer
  const k = ((p % 1) + 1) % 1 * 4, i = Math.floor(k), u = smooth(k - i);
  W.leafMats.forEach((m, j) => mix((SEASONS[i] || W.leafBase)[j], (SEASONS[(i + 1) % 4] || W.leafBase)[j], u, m.color));
  W.grassMats.forEach((m, j) => mix((GSEASON[i] || W.grassBase)[j], (GSEASON[(i + 1) % 4] || W.grassBase)[j], u, m.color));
}
function motes(W, t, on) {
  W.motes.forEach((m, i) => {
    const s = m.userData.s;
    if (!on) { m.position.y = -50; return; }
    const fall = (t * (0.7 + s[0] * 0.6) + s[1] * 15) % 15;
    m.position.set(-9 + s[2] * 18 + Math.sin(t * 0.9 + i) * 1.2, 15.5 - fall, -6 + s[3] * 15 + Math.cos(t * 0.7 + i * 2) * 0.8);
    m.rotation.set(t * (1 + s[0]) + i, t * 0.7 + i, t * (0.6 + s[1]));
  });
}
function dropBlock(m, dt, x, y0, z) { // falls off a ruin, bounces once
  if (dt < 0) { m.position.set(x, y0, z - 0.4); m.rotation.set(0, 0, 0); return; }
  const T = Math.sqrt(2 * (y0 - 0.5) / 18);
  let y; const zz = z + Math.min(dt, T + 0.5) * 2.2;
  if (dt < T) y = y0 - 9 * dt * dt; else { const d2 = dt - T; y = 0.5 + Math.max(0, 3.2 * d2 - 9 * d2 * d2); }
  m.position.set(x, y, zz); m.rotation.set(Math.min(dt, T + 0.36) * 4, 0, Math.min(dt, T + 0.36) * 3);
}
const IMPACTS = [2.38, 20.95, 26.25, 27.15, 28.05, 35.33, 43.72];
const PUNCH = [[2.38, 0.5, 1.2], [12.78, 0.35, 0.3], [20.95, 0.4, 0.6], [22.0, 0.7, 0.5], [35.33, 0.7, 0.9], [43.72, 0.6, 0.4], [46.0, 0.5, 2.0]];
function camFx(camera, t) {
  let z = 0;
  for (const [t0, amt, hold] of PUNCH) z = Math.max(z, amt * ease(t, t0, t0 + 0.1) * (1 - ease(t, t0 + hold, t0 + hold + 0.35)));
  camera.fov = 55 - 11 * z; camera.updateProjectionMatrix();
  let s = 0;
  for (const t0 of IMPACTS) if (t >= t0 && t < t0 + 0.6) s += Math.exp(-(t - t0) * 8);
  camera.position.x += Math.sin(t * 91) * 0.1 * s; camera.position.y += Math.sin(t * 77 + 1) * 0.08 * s;
}
const A_SLOT = [-2.5, ROOF_Y + 0.675, -0.5], B_SLOT = [1.5, ROOF_Y + 0.675, 2.5];

export function update(W, camera, t) {
  const {sam, leo, kidSam, kidLeo} = W;
  for (const a of [sam, leo, kidSam, kidLeo]) { a.reset(); a.setOpacity(1); a.setFace('neutral'); }
  hide(kidSam); hide(kidLeo);
  W.carry.position.set(0, -50, 0); W.carry.scale.setScalar(1);
  W.setBurst([0, 0, 0], -1);
  W.beam.visible = false;
  W.setTreehouse({ring: 38});
  for (let i = 0; i < 3; i++) W.setHouse(i, -1, 12);
  W.clouds.position.x = t * 0.5;
  setSeason(W, 0);
  W.fall.forEach((m) => m.position.set(0, -50, 0));
  const C = CUTS;
  const atTree = t >= C.s1b && !(t >= C.s2 && t < C.s3) && !(t >= C.s7a && t < C.s7b);
  motes(W, t, atTree);

  if (t < C.s1b) {
    // ---- shot 1a: rushing through the dead town ----
    setMood(W, 'dead', 'dead', 0, [-56, 0, 6]);
    W.scene.fog.near = 8; W.scene.fog.far = 40;
    hide(sam); hide(leo);
    const u = t / C.s1b, e = 1 - Math.pow(1 - u, 1.8);
    camera.position.set(lerp(-75, -52, e), lerp(0.9, 2.6, e), 6.6 + Math.sin(u * 2.4) * 0.5);
    camera.lookAt(camera.position.x + 10, lerp(3.4, 2.9, e), 4.6);
    camera.rotation.z += Math.sin(u * 3.1) * 0.035;
    dropBlock(W.fall[0], t - 0.35, -64, 5.5, 0.6); dropBlock(W.fall[1], t - 0.95, -56, 6.5, -0.6); dropBlock(W.fall[2], t - 1.45, -49.5, 5.5, 0.3);
    dropBlock(W.fall[3], t - 0.7, -59, 6.5, 14.8); 
  } else if (t < C.s2) {
    // ---- shot 1b: who is that on the roof ----
    setMood(W, 'tease', 'tease', 0, [0, 8, 2]);
    camPath(camera, 's1b', CAM.s1b, t);
    hide(sam);
    place(leo, ...LEO_POS, LEO_BACK);
  } else if (t < C.s3) {
    // ---- shot 2: spawn in the dead town ----
    setMood(W, 'dead', 'dead', 0, [-46, 0, 3]);
    const ts = t;
    camPath(camera, 's2', CAM.s2, ts);
    hide(leo);
    dropBlock(W.fall[0], t - 6.35, -45.6, 5.5, 0.4); dropBlock(W.fall[1], t - 7.6, -42.2, 4.5, 0.2);
    const walkT = ease(ts, 5.0, 8.9);
    const x = lerp(-48, -41.0, sat(ts, 5.0, 8.9));
    place(sam, x, 0, 6, Math.PI / 2 - 0.5);
    const sp = sat(ts, C.s2, C.s2 + 0.35);
    sam.root.scale.setScalar(outBack(sp));
    if (ts < 5.0) { sam.idle(ts); sam.head.rotation.y = lerp(0.5, -0.4, ease(ts, 4.5, 5.0)); }
    else { sam.walk(ts); sam.head.rotation.y = Math.sin((ts - 5) * 1.5) * 0.55; }
    sam.setFace(ts > 6.2 ? 'worried' : 'neutral');
    W.beam.visible = ts < C.s2 + 0.7;
    W.beam.position.set(-48, 7, 6);
    W.beam.material.opacity = 0.55 * (1 - sat(ts, C.s2 + 0.1, C.s2 + 0.7));
    void walkT;
  } else if (t < C.s4) {
    // ---- shot 3: the one treehouse, a player placing a block ----
    setMood(W, 'alive', 'alive', 0, [0, 4, 2]);
    camPath(camera, 's3', CAM.s3, t);
    place(sam, -3.3, GY, 13.2, Math.PI - 0.25);
    sam.idle(t); sam.head.rotation.x = -0.45;
    place(leo, ...LEO_POS, LEO_BACK);
    const placed = t >= EV.place;
    W.setTreehouse({ring: placed ? 39 : 38});
    const reach = ease(t, 11.6, 12.3) * (1 - ease(t, EV.place + 0.15, EV.place + 0.6));
    leo.armL.rotation.x = -0.75 * reach; leo.armR.rotation.x = -0.75 * reach;
    leo.torso.rotation.x = 0.5 * reach;
    if (!placed) {
      const d = ease(t, 12.25, EV.place);
      W.carry.material.color.set('#3d7fe0');
      W.carry.position.set(A_SLOT[0], lerp(ROOF_Y + 1.75, A_SLOT[1], d), lerp(0.05, A_SLOT[2], d));
    } else {
      const m = W.ring[38];
      m.scale.setScalar(lerp(1.25, 1, outBack(sat(t, EV.place, EV.place + 0.25))));
      W.setBurst(A_SLOT, t - EV.place);
    }
  } else if (t < C.s5) {
    // ---- shot 4: he never moves ----
    setMood(W, 'alive', 'alive', 0, [0, 4, 4]);
    camPath(camera, 's4', CAM.s4, t);
    W.setTreehouse({ring: 39});
    place(leo, ...LEO_POS, LEO_BACK);
    const turn = ease(t, 16.45, 16.95);
    place(sam, -5.5, GY, 9.6, lerp(2.82, -0.27, turn));
    // two jumps, then a big wave, then a shrug to camera
    const j1 = sat(t, 13.7, 14.2), j2 = sat(t, 14.35, 14.85);
    const hop = Math.sin(j1 * Math.PI) * 0.75 + Math.sin(j2 * Math.PI) * 0.75;
    sam.body.position.y = hop;
    const waveK = ease(t, 13.6, 13.9) * (1 - ease(t, 16.3, 16.6));
    sam.armR.rotation.z = waveK * (2.55 + Math.sin(t * 13) * 0.4);
    sam.armL.rotation.z = -waveK * (t > 15.75 ? 2.55 + Math.sin(t * 13 + 1) * 0.4 : 0.2);
    sam.head.rotation.x = -0.5 * (1 - turn);
    const shrug = ease(t, 16.7, 17.0);
    sam.armL.rotation.z -= shrug * 0.9; sam.armR.rotation.z += shrug * 0.9;
    sam.armL.rotation.x = -shrug * 0.4; sam.armR.rotation.x = -shrug * 0.4;
    sam.setFace(turn > 0.5 ? 'worried' : 'neutral');
    const bp = outBack(sat(t, EV.hello, EV.hello + 0.22)) * (1 - sat(t, 16.35, 16.5));
    if (t < 15.2) sam.say(['hello??'], bp);
    else sam.say(['anyone', 'there??'], outBack(sat(t, 15.2, 15.4)) * (1 - sat(t, 16.35, 16.5)));
    sam.bubble.position.y = 2.75 + hop;
  } else if (t < C.s6) {
    // ---- shot 5: the sign ----
    setMood(W, 'alive', 'alive', 0, [3, 2, 6]);
    camPath(camera, 's5', CAM.s5, t);
    W.setTreehouse({ring: 39});
    place(leo, ...LEO_POS, LEO_BACK);
    const w = sat(t, 17.55, 19.3);
    const x = lerp(-0.6, 2.7, w), z = lerp(10.2, 7.2, w);
    place(sam, x, GY, z, w < 1 ? Math.PI - 0.45 : lerp(Math.PI - 0.45, Math.PI - 0.95, ease(t, 19.3, 19.6)));
    if (w < 1) sam.walk(t); else sam.idle(t);
    sam.head.rotation.y = -0.35 * ease(t, 18.6, 19.4);
  } else if (t < C.s7a) {
    // ---- shot 6: my name is Sam ----
    setMood(W, 'alive', 'alive', 0, [3, 2, 6]);
    camPath(camera, 's6', CAM.s6, t);
    W.setTreehouse({ring: 39});
    place(leo, ...LEO_POS, LEO_BACK);
    place(sam, 3.6, GY, 7.4, lerp(-0.5, 0.22, ease(t, 21.6, 22.1)));
    sam.idle(t);
    sam.setFace('surprised');
    sam.head.rotation.y = lerp(-0.3, 0.0, ease(t, 21.7, 22.2));
    sam.head.rotation.x = -0.12 * ease(t, 23.2, 23.6);
    sam.body.position.y += Math.sin(sat(t, 21.75, 22.05) * Math.PI) * 0.12;
    const tp = outBack(sat(t, 22.95, 23.2));
    sam.tag.visible = tp > 0.01;
    const pulse = 1 + 0.18 * Math.sin(sat(t, 23.9, 24.4) * Math.PI);
    sam.tag.scale.set(sam.tag.userData.base[0] * tp * pulse * 0.9, sam.tag.userData.base[1] * tp * pulse * 0.9, 1);
  } else if (t < C.s7b) {
    // ---- shot 7a: untouched builds get deleted ----
    setMood(W, 'dead', 'dead', 0, [-121, 0, 2]);
    camPath(camera, 's7a', CAM.s7a, t);
    hide(sam); hide(leo);
    for (let i = 0; i < 3; i++) {
      const dt = t - EV.delete[i];
      const days = Math.min(30, Math.round(30 + dt * 5));
      W.setHouse(i, dt, Math.max(12, days));
    }
  } else if (t < C.s8a) {
    // ---- shot 7b: eight years of one block a month ----
    camPath(camera, 's7b', CAM.s7b, t);
    hide(sam);
    const lin = sat(t, EV.tlStart, EV.tlEnd);
    const months = lin * 96;
    setMood(W, 'alive', 'gold', 0.25, [0, 4, 2]);
    setSeason(W, lin >= 1 ? 0 : months / 24);
    const n = Math.min(39, Math.floor(lin * 39.99));
    W.setTreehouse({ring: n});
    if (n > 0 && n <= 39) {
      const f = (lin * 39.99) % 1;
      const m = W.ring[n - 1];
      if (lin < 1) m.scale.setScalar(lerp(1.35, 1, sat(f, 0, 0.6)));
    }
    // Leo pops in next to the newest block, then logs off again
    const f = (lin * 39.99) % 1;
    const vis = lin > 0 && lin < 1 && f < 0.62;
    if (vis && n > 0) {
      const m = W.ring[n - 1].userData.home;
      const ix = clamp(m.x * 0.52, -1.4, 1.4), iz = clamp(m.z * 0.52, -1.4, 1.4);
      place(leo, ix, ROOF_Y, iz, Math.PI + 0.35 * Math.sin(n * 2.3));
      leo.armL.rotation.x = -1.2; leo.armR.rotation.x = -1.2;
      leo.root.scale.setScalar(lerp(0.6, 1, sat(f, 0, 0.2)));
    } else if (lin >= 1) {
      place(leo, ...LEO_POS, LEO_BACK);
    } else hide(leo);
  } else if (t < C.s8b) {
    // ---- shot 8a: his username ----
    setMood(W, 'alive', 'gold', 0.4, [0, 6, 2]);
    camPath(camera, 's8a', CAM.s8a, t);
    W.setTreehouse({ring: 39});
    hide(sam);
    place(leo, ...LEO_POS, LEO_BACK);
    const tp = outBack(sat(t, EV.leoTag, EV.leoTag + 0.25));
    leo.tag.visible = tp > 0.01;
    leo.tag.scale.set(leo.tag.userData.base[0] * tp * 1.6, leo.tag.userData.base[1] * tp * 1.6, 1);
    leo.tag.position.y = 3.05;
  } else if (t < C.s9a) {
    // ---- shot 8b: flashback, two kids building the first walls ----
    setMood(W, 'flash', 'flash', 0, [0, 6, 2]);
    camPath(camera, 's8b', CAM.s8b, t);
    hide(sam); hide(leo);
    const prog = sat(t, 37.3, 40.6);
    const nw = Math.floor(27 + prog * 19);
    W.setTreehouse({walls: nw, roof: false, ring: 0});
    const f = (27 + prog * 19) % 1;
    if (nw > 0 && nw <= W.walls.length) W.walls[nw - 1].scale.setScalar(lerp(1.3, 1, sat(f, 0, 0.5)));
    kidSam.root.visible = true; kidLeo.root.visible = true;
    // little Sam bounces with excitement, big brother places the blocks
    place(kidSam, 1.0, 6, 3.3, 0.35 - 0.95 * ease(t, EV.vanish + 0.1, EV.vanish + 0.6));
    const hop = Math.abs(Math.sin(t * 6.2)) * 0.22 * (1 - ease(t, EV.vanish - 0.2, EV.vanish + 0.1));
    kidSam.body.position.y = hop;
    const cheer = 1 - ease(t, EV.vanish - 0.2, EV.vanish + 0.2);
    kidSam.armL.rotation.z = -2.5 * cheer; kidSam.armR.rotation.z = 2.5 * cheer;
    kidSam.setFace(t < EV.vanish ? 'happy' : 'worried');
    kidSam.head.rotation.y = -0.5 * ease(t, EV.vanish + 0.1, EV.vanish + 0.5);
    place(kidLeo, -1.0, 6, 3.35, Math.PI + 0.25);
    const lift = 0.5 + 0.5 * Math.sin(t * 8.2);
    kidLeo.armL.rotation.x = -1.2 - lift * 0.5; kidLeo.armR.rotation.x = -1.2 - lift * 0.5;
    const gone = ease(t, EV.vanish, EV.vanish + 0.55);
    kidLeo.setOpacity(1 - gone);
    kidLeo.root.visible = gone < 0.98;
  } else if (t < C.s9b) {
    // ---- shot 9a: climbing ----
    setMood(W, 'alive', 'gold', 0.6, [1, 4, 4]);
    camPath(camera, 's9a', CAM.s9a, t);
    W.setTreehouse({ring: 39});
    place(leo, ...LEO_POS, LEO_BACK);
    const y = lerp(GY + 0.5, 4.4, sat(t, C.s9a - 0.1, C.s9b + 0.05));
    place(sam, 2.6, y, 4.45, Math.PI);
    sam.climb(t);
    sam.head.rotation.x = -0.35;
  } else if (t < C.s10) {
    // ---- shot 9b: the last block ----
    const done = t >= EV.lastBlock;
    setMood(W, 'alive', 'gold', lerp(0.6, 1, ease(t, EV.lastBlock, EV.lastBlock + 0.6)), [0, 8, 2]);
    camPath(camera, 's9b', CAM.s9b, t);
    W.setTreehouse({ring: done ? 40 : 39});
    place(leo, ...LEO_POS, LEO_BACK);
    place(sam, 1.5, ROOF_Y, 1.45, 0.12);
    sam.idle(t, 0.5);
    const d = ease(t, 43.0, EV.lastBlock);
    const up = 1 - ease(t, EV.lastBlock + 0.1, EV.lastBlock + 0.5);
    sam.armL.rotation.x = lerp(-2.0, -1.0, d) * up; sam.armR.rotation.x = lerp(-2.0, -1.0, d) * up;
    sam.head.rotation.x = 0.25 * d * up;
    sam.setFace(done ? 'smile' : 'neutral');
    if (!done) {
      W.carry.material.color.set('#ffc233');
      W.carry.position.set(1.5, lerp(ROOF_Y + 2.05, B_SLOT[1], d), lerp(2.2, B_SLOT[2], d));
    } else {
      const dt = t - EV.lastBlock;
      W.ring[39].scale.setScalar(lerp(1.4, 1, outBack(sat(dt, 0, 0.3))));
      W.setBurst(B_SLOT, dt, 1.6);
      // a happy ripple runs around the whole parapet
      W.ring.forEach((m, i) => {
        if (i === 39) return;
        const h = m.userData.home;
        const dist = Math.hypot(h.x - B_SLOT[0], h.z - B_SLOT[2]);
        const u = sat(dt - dist * 0.06, 0, 0.3);
        m.position.y = h.y + Math.sin(u * Math.PI) * 0.22;
      });
    }
  } else if (t >= C.s11) {
    // ---- shot 11: side by side on the wall ----
    setMood(W, 'gold', 'gold', 0, [0, 8, 2]);
    camPath(camera, 's11', CAM.s11, t);
    W.setTreehouse({ring: 40});
    place(sam, -0.55, ROOF_Y + 0.29, 2.55, 0.12); place(leo, 0.95, ROOF_Y + 0.29, 2.55, -0.12);
    sam.sit(t, 0); leo.sit(t, 1.7);
    sam.setFace('happy'); leo.setFace('happy');
    sam.head.rotation.y = 0.35 * ease(t, 49.0, 49.4); leo.head.rotation.y = -0.35 * ease(t, 49.3, 49.7);
    sam.say(['missed you'], outBack(sat(t, 49.05, 49.3)));
    sam.bubble.position.y = 2.6;
  } else {
    // ---- shot 10: he turns around ----
    setMood(W, 'gold', 'gold', 0, [0, 8, 2]);
    camPath(camera, 's10', CAM.s10, t);
    W.setTreehouse({ring: 40});
    place(sam, 1.5, ROOF_Y, 1.45, lerp(0.12, -1.6, ease(t, 44.45, 44.9)));
    sam.idle(t);
    sam.setFace('smile');
    const turn = ease(t, EV.turn, EV.turn + 0.95);
    const hopU = sat(t, EV.turn + 0.1, EV.turn + 0.75);
    place(leo, lerp(LEO_POS[0], LEO_END[0], smooth(hopU)), lerp(LEO_POS[1], LEO_END[1], hopU * hopU) + Math.sin(hopU * Math.PI) * 0.45, lerp(LEO_POS[2], LEO_END[2], smooth(hopU)), lerp(LEO_BACK, LEO_FRONT, turn));
    leo.head.rotation.y = 0.5 * Math.sin(turn * Math.PI) * 0.6;
    leo.idle(t, turn);
    leo.setFace(t > 47.3 ? 'happy' : 'smile');
    leo.tag.visible = true;
    // typed chat
    const full = 'took you long enough';
    const k = Math.round(sat(t, EV.typeStart, EV.typeEnd) * full.length);
    if (t >= EV.typeStart - 0.12) {
      const txt = full.slice(0, k);
      const l1 = txt.slice(0, 8), l2 = txt.slice(9);
      const pop = outBack(sat(t, EV.typeStart - 0.12, EV.typeStart + 0.1));
      leo.say([l1 + (k < 9 && k < full.length ? '|' : ''), l2 + (k >= 9 && k < full.length ? '|' : '')], pop);
      leo.bubble.position.y = 3.25;
    }
    // little wave at the very end
    const wv = ease(t, 47.3, 47.6);
    leo.armR.rotation.z = wv * (2.4 + Math.sin(t * 12) * 0.35);
  }
  camFx(camera, t);
  camera.updateMatrixWorld();
}
