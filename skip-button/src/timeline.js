// Everything that changes over time. Driven only by t (seconds); every frame starts from a clean reset.
// Cuts and beats come from the narration timing in sentence_times.json.
import * as THREE from 'three';
import {clamp, lerp, sat, smooth, ease, outBack, rng} from './kit.js';
import {TB, IC, MR, BN, CAL, NPART, NCH, NPEOPLE, LINE} from './world.js';
import times from './sentence_times.json';

const S = Object.fromEntries(times.sentences.map((s) => [s.id, s]));
const wt = (id, w) => S[id].words.find((x) => x.w.toLowerCase().startsWith(w)).t;
export const END = times.duration;

// ---- beats ----
const P0 = wt('hook', 'skips') + 0.02;                // first press: the sky whips round
const SK1 = wt('hw2', 'skipped') - 0.04, SK2 = wt('line2', 'skipped') - 0.04, SK3 = wt('broc2', 'skipped') - 0.04;
const M0 = S.mont.start - 0.15, M1 = S.mont.end + 0.2;  // the montage: age 0 -> 1
const MW = ['school', 'chores', 'bedtime', 'mondays', 'february'].map((w) => wt('mont', w));
const BEARD = wt('beard', 'beard') - 0.05;
const RP = S.back.start - 0.05, R1 = S.did.start - 0.12;   // rewind: age 1 -> 0
const ATE = wt('did', 'ate');
const DROP = S.mostly.start - 0.1;
const LAUGH = wt('wait', "that's");
const THROW = wt('throw', 'threw') + 0.1;
const DP = S.dog.end + 0.42;
const RS = [-2.4, 0.05, -1.2], DE = [-1.95, 0, -0.9];          // where the remote lands; where the dog stops                          // the dog's paw lands on SKIP
export const EV = {P0, SK1, SK2, SK3, M0, M1, MW0: MW[0], MW1: MW[1], MW2: MW[2], MW3: MW[3], MW4: MW[4], BEARD, RP, R1, ATE, DROP, LAUGH, THROW, DP};

export const C = {
  hookA: 0, hookB: P0 - 0.02, hw: S.hw.start - 0.15, line: S.line.start - 0.15, broc: S.broc.start - 0.15, mont: M0,
  mirror: S.mirror.start - 0.12, beard: S.beard.start - 0.1, knees: S.knees.start - 0.08, leo: S.leo.start - 0.15, good: S.good.start - 0.15,
  rew: S.rew.start - 0.15, back: RP, did: R1, mostly: S.mostly.start - 0.12, wait: S.wait.start - 0.15, lesson: S.lesson.start - 0.12,
  throw: S.throw.start - 0.12, dog: S.dog.start - 0.12, gpa: DP + 0.55,
};
const ORDER = Object.entries(C).sort((a, b) => a[1] - b[1]);
export function shotAt(t) { let id = ORDER[0][0]; for (const [k, s] of ORDER) if (t >= s) id = k; return id; }
export function flash(t) {
  let a = 0;
  for (const [T, k] of [[P0, 0.5], [SK1, 0.35], [SK2, 0.35], [SK3, 0.35], [RP, 0.4], [DP + 0.15, 0.6]]) if (t >= T) a = Math.max(a, k * Math.exp(-(t - T) * 9));
  return a;
}
// overlays: fast-forward (>>) and rewind (<<)
export function fxAt(t) {
  const win = (a, b) => (t >= a && t < b ? 1 : 0);
  const ff = Math.max(win(P0, P0 + 0.75), win(SK1, SK1 + 0.5), win(SK2, SK2 + 0.5), win(SK3, SK3 + 0.5), win(M0 + 0.1, M1 - 0.1), win(DP + 0.1, DP + 0.6));
  return {ff, rew: win(RP + 0.05, R1 - 0.05)};
}

// ---- age: 0 kid, 1 grandpa ----
function age(t) {
  if (t < M0 + 0.2) return 0;
  if (t < RP) return smooth(sat(t, M0 + 0.2, M1 - 0.2));
  return 1 - smooth(sat(t, RP + 0.1, R1 - 0.15));
}

// ---- moods: a physical sky, a sun, fog, and sky light from an environment map ----
const MOODS = {
  sunny:  {elev: 46, azim: -35, turb: 1.6, ray: 2.2, sun: '#fff1dc', sunI: 3.4, hemi: 0.35, fog: '#bcd6ee', fogD: 0.008, env: 0.9, ground: '#ffffff', stars: 0},
  golden: {elev: 16, azim: -70, turb: 5.0, ray: 1.8, sun: '#ffd09a', sunI: 3.6, hemi: 0.3, fog: '#f1d6ad', fogD: 0.012, env: 0.8, ground: '#fff2d8', stars: 0},
  sunset: {elev: 3, azim: -80, turb: 8.0, ray: 2.6, sun: '#ff9a5a', sunI: 2.6, hemi: 0.28, fog: '#e8a07a', fogD: 0.015, env: 0.6, ground: '#ffd8b8', stars: 0},
  night:  {elev: -14, azim: -35, turb: 2.0, ray: 0.6, sun: '#9fb6ff', sunI: 0.55, hemi: 0.22, fog: '#18213c', fogD: 0.02, env: 0.35, ground: '#9fb0d0', stars: 1},
};
const _ca = new THREE.Color(), _cb = new THREE.Color(), _sd = new THREE.Vector3();
let RENDERER = null; export function setRenderer(r) { RENDERER = r; }
function env(W, name, focus = [0, 0, 0], size = 10, mix = null, k = 0) {
  const a = MOODS[name], b = mix ? MOODS[mix] : a, L = (key) => lerp(a[key], b[key], k);
  const col = (key) => _ca.set(a[key]).lerp(_cb.set(b[key]), k);
  const elev = L('elev'), azim = L('azim');
  W.skyU.turbidity.value = L('turb'); W.skyU.rayleigh.value = L('ray');
  const sd = W.setSun(Math.max(elev, -20), azim);
  W.scene.fog.color.copy(col('fog')); W.scene.fog.density = L('fogD');
  W.sun.color.copy(col('sun')); W.sun.intensity = L('sunI') * clamp(elev / 6 + 0.25, 0.15, 1) ; W.hemi.intensity = L('hemi');
  W.groundMat.color.copy(col('ground'));
  W.starMat.opacity = L('stars');
  // the light comes from where the sun is in the sky (or the moon at night)
  _sd.copy(sd); if (elev < 0) _sd.set(-sd.x, -sd.y * 0.6 + 0.5, -sd.z).normalize();
  W.sun.target.position.set(focus[0], focus[1], focus[2]); W.sun.position.set(focus[0] + _sd.x * 40, focus[1] + Math.max(_sd.y, 0.12) * 40, focus[2] + _sd.z * 40); W.sun.target.updateMatrixWorld();
  const sc = W.sun.shadow.camera;
  if (sc.right !== size) { sc.left = -size; sc.right = size; sc.top = size; sc.bottom = -size; sc.near = 1; sc.far = 100; sc.updateProjectionMatrix(); }
  if (RENDERER) { W.scene.environment = W.envFor(RENDERER, elev, azim, L('turb'), L('ray')); W.scene.environmentIntensity = L('env'); }
  W.wheel.rotation.z = 0;
}
// days racing by: ang is the sun's angle (0 = noon)
function spinSky(W, ang, focus, size = 10) {
  const day = clamp(Math.cos(ang) * 1.4 + 0.3);
  env(W, 'night', focus, size, 'sunny', day);
  const elev = 62 * Math.cos(ang);
  W.setSun(elev, -35 + 30 * Math.sin(ang));
  W.wheel.rotation.z = ang;
  W.clouds.rotation.y = ang * 0.15;
}

// ---- helpers ----
const mixv = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const place = (a, p, ry = 0) => { a.root.position.set(p[0], p[1], p[2]); a.root.rotation.y = ry; };
const imp = (t, T, k = 9) => (t >= T ? Math.exp(-(t - T) * k) : 0);
const cam = (W, p, l, fov = 50, o = {}) => { W.cam = {p, l, fov, roll: o.roll || 0, near: o.near || 0.1, raw: o.raw}; };
const _v = new THREE.Vector3();
function wpos(obj) { let r = obj; while (r.parent) r = r.parent; r.updateMatrixWorld(true); obj.getWorldPosition(_v); return [_v.x, _v.y, _v.z]; }
const PR = (() => { const r = rng(909); return Array.from({length: NPART}, () => [r(), r(), r(), r()]); })();

function hero(W, t, p, ry, o = {}) {
  const h = W.hero; h.root.visible = true; place(h, p, ry); h.idle(t, 1.2);
  const a = o.age != null ? o.age : age(t);
  h.root.scale.setScalar(1 + 0.12 * a); h.setBeard(1.3 * smooth(sat(a, 0.08, 1)), smooth(sat(a, 0.35, 1)));
  if (a > 0.6) { h.torso.rotation.x = 0.12 * (a - 0.6) / 0.4; h.head.rotation.x = -0.08; }
  return h;
}
function holdUp(h, k = 1) { h.armR.rotation.x = -1.25 * k; h.armR.rotation.z = 0.12 * k; }
function remoteIn(W, show = true) { W.remoteHand.g.visible = show; }
function press(W, t, T, rew = false) {            // a quick button push around T
  const k = t > T - 0.08 && t < T + 0.18 ? Math.sin(sat(t, T - 0.08, T + 0.18) * Math.PI) : 0;
  if (rew) W.remoteHand.pressRew(k); else W.remoteHand.press(k);
  return k;
}
function people(W, t, mode, o = {}) {
  W.people.forEach((a, i) => {
    a.reset(); a.root.visible = true; a.idle(t + i, 1);
    if (mode === 'line') {                       // queue at the ice-cream stand, facing it
      const k = o.zip != null ? o.zip : 0, d = smooth(sat(k, i * 0.08, i * 0.08 + 0.45));
      const p = LINE(i); place(a, [p[0] + (i % 2 ? 0.06 : -0.06), 0, lerp(p[2], IC[2] + 0.3, d)], Math.PI + (i % 2 ? 0.1 : -0.12));
      if (d > 0.98) a.root.visible = false;
      if (d > 0 && d < 1) a.walk(t * 3, 1.4);
      a.setFace(['neutral', 'smile', 'neutral', 'worried', 'neutral', 'smile'][i]);
      if (o.chat) { a.head.rotation.y = Math.sin(t * 1.3 + i) * 0.35; a.setFace(i % 2 ? 'smile' : 'happy'); }
    } else if (mode === 'zoom') {                // the montage: people race round the plaza, far behind him
      const r = PR[i], a0 = r[2] * 6.28 + t * (2.2 + r[0]) * (i % 2 ? 1 : -1), R = 8 + r[3] * 2;
      place(a, [Math.sin(a0) * R, 0, Math.cos(a0) * R - 3], a0 + (i % 2 ? Math.PI / 2 : -Math.PI / 2)); a.walk(t * 4, 1.6);
    } else if (mode === 'plaza') {
      const spots = [[-4, -2, 0.8], [3.2, -3.8, -0.5], [-3.5, 3.6, 2.4], [4.8, 2.6, -2.2], [-1.2, -5, 0.2], [6.6, -1, -1.4]];
      place(a, [spots[i][0], 0, spots[i][1]], spots[i][2]); a.setFace(i % 2 ? 'smile' : 'happy');
    }
    a.applyFace(t + i * 0.37);
  });
}
function chickens(W, t, n = NCH, c = [0, 0, 0], R = 5, speed = 0.35) {
  for (let i = 0; i < NCH; i++) {
    if (i >= n) { W.ch.hide(i); continue; }
    const a = i * 1.7 + t * speed, r = R * (0.6 + 0.4 * ((i * 37) % 10) / 10);
    W.ch.set(i, c[0] + Math.sin(a) * r, Math.abs(Math.sin(t * 7 + i)) * 0.06, c[2] + Math.cos(a) * r * 0.7, a + Math.PI / 2, 0.15 * Math.max(0, Math.sin(t * 5 + i)), 0.85);
  }
}
function parts(W, t, mode, o = {}) {
  W.partsMat.color.set(o.col || '#ffffff');
  for (let i = 0; i < NPART; i++) {
    const r = PR[i];
    if (mode === 'poof') {                       // a puff of smoke/sparkles at o.p from time o.T
      const dt = t - o.T; if (dt < 0 || dt > 0.9) { W.parts.set(i, 0, -80, 0, 0.001); continue; }
      const a = r[0] * 6.283, sp = (0.6 + r[1] * 1.6) * (o.s || 1);
      W.parts.set(i, o.p[0] + Math.cos(a) * sp * dt, o.p[1] + r[2] * 0.4 + (0.8 + r[3] * 1.6) * dt, o.p[2] + Math.sin(a) * sp * dt, 0.16 * (o.s || 1) * (1 - dt / 0.9), dt * 6 + i);
    } else if (mode === 'leaves') {
      const u = (t * (0.12 + r[0] * 0.1) + r[1]) % 1;
      W.parts.set(i, o.p[0] + 6 - u * 12 + Math.sin(t + i) * 0.3, 0.2 + r[2] * 2.2 + Math.sin(u * 9 + i) * 0.3, o.p[2] + (r[3] - 0.5) * 6, 0.06, t * 3 + i);
    } else if (mode === 'motes') {
      const u = (t * (0.05 + r[0] * 0.05) + r[1]) % 1;
      W.parts.set(i, o.p[0] + (r[2] - 0.5) * 8, 0.3 + u * 3, o.p[2] + (r[3] - 0.5) * 6, 0.03 + r[0] * 0.02, t + i);
    } else W.parts.set(i, 0, -80, 0, 0.001);
  }
}
function papers(W, t, mode) {                     // 'pile' | 'fly' (time-lapse from SK1) | 'none' | 'small'
  W.papers.forEach((m, i) => {
    const [x, y, z, r] = m.userData.base;
    m.visible = mode !== 'none' && !(mode === 'small' && i > 5);
    m.position.set(x, y, z); m.rotation.set(0, r, 0);
    if (mode === 'fly') {
      const dt = t - (SK1 + 0.02 + (23 - i) * 0.012); if (dt > 0) {
        const v = m.userData.v; m.position.set(x + v[0] * dt, y + v[1] * dt - 5 * dt * dt, z + v[2] * dt); m.rotation.set(v[3] * dt, r + v[3] * dt, 0);
        if (dt > 0.6) m.visible = false;
      }
    }
  });
}
function sitAt(W, t, h, look = 0) {              // on the stool, facing the table
  place(h, [TB[0], 0, TB[2] + 0.86], Math.PI); h.sit(t); h.legL.rotation.x = h.legR.rotation.x = -Math.PI / 2;
  h.armL.rotation.x = h.armR.rotation.x = -0.9; h.head.rotation.y = look;
}
function dogAt(W, t, p, ry, mode = 'sit') {
  const d = W.dog; d.root.visible = true; d.root.position.set(p[0], p[1], p[2]); d.root.rotation.y = ry;
  if (mode === 'walk') d.walk(t, 1); else if (mode === 'sit') { d.body.rotation.x = -0.35; d.legs[2].rotation.x = d.legs[3].rotation.x = -1.1; d.body.position.y = -0.12; }
  d.wag(t, mode === 'old' ? 0.25 : 1);
  return d;
}

// ---- reset ----
function reset(W) {
  for (const a of [W.hero, W.refl, W.leo]) { a.reset(); a.root.visible = false; a.setBeard && a.setBeard(0); }
  W.leo.grown(false);
  for (const a of W.people) { a.reset(); a.root.visible = false; }
  W.remoteHand.g.visible = false; W.remote.g.visible = false; W.remoteHand.press(0); W.remoteHand.pressRew(0); W.remoteHand.drawScreen('SKIP');
  W.myCone.visible = false; W.dog.reset();
  W.sheet.visible = false; W.pencil.visible = false; W.plate.visible = false; W.broc.scale.setScalar(1); W.florets.forEach((f) => { f.visible = true; });
  papers(W, 0, 'none');
  W.calPageMat.map = W.calPages[0]; W.calFlip.visible = false;
  for (let k = 0; k < 3; k++) W.setBurst(k, [0, 0, 0], -1);
  W.clouds.rotation.y = 0; W.cal.visible = false;
  W.shake = 0; W.dof = 1; W.focus = null;
}

// ---- shots ----
const HP = [0, 0, 0.6];   // where the hero stands on the plaza
const SHOT = {
  // a close-up of the remote: the big red SKIP button, pulsing
  hookA(W, t) {
    env(W, 'sunny', HP, 6); chickens(W, t, 3); parts(W, t);
    const h = hero(W, t, HP, 0); holdUp(h, 1); remoteIn(W); h.setFace('smile'); h.head.rotation.x = 0.35;
    W.remoteHand.glowMat.opacity = 0.18 + 0.12 * Math.sin(t * 9); W.remoteHand.drawScreen('SKIP');
    press(W, t, P0);
    const r = wpos(W.remoteHand.skip), u = ease(t, 0, P0);
    cam(W, add(r, mixv([0.55, 0.75, 0.9], [0.28, 0.42, 0.5], u)), add(r, [0, 0.0, 0]), 46, {near: 0.02, raw: true});
    W.dof = 1.3;
  },
  // he presses it: a whole day whips by in under a second
  hookB(W, t) {
    const k = ease(t, P0, P0 + 0.8), ang = k * Math.PI * 2;
    spinSky(W, 0.35 + ang, HP, 8); chickens(W, t, 4, [0, 0, 0], 5); parts(W, t);
    people(W, t, k > 0 && k < 1 ? 'zoom' : 'plaza');
    const h = hero(W, t, HP, 0.2); holdUp(h, 1); remoteIn(W); press(W, t, P0);
    h.setFace(k < 1 && t > P0 ? 'surprised' : 'happy'); h.head.rotation.x = -0.15;
    W.shake = 0.03 * (k > 0 && k < 1 ? 1 : 0);
    const u = ease(t, P0, C.hw);
    cam(W, mixv(add(HP, [-1.5, 0.6, 3.6]), add(HP, [-1.8, 0.8, 4.4]), u), add(HP, [0, 2.4, 0]), 62, {raw: true});
  },
  // a tower of homework taller than he is
  hw(W, t) {
    env(W, 'sunny', TB, 6); chickens(W, t, 3, [0, 0, 0], 5); parts(W, t);
    const h = hero(W, t, [0, 0, 0], 0); sitAt(W, t, h); remoteIn(W);
    const after = t > SK1 + 0.3;
    papers(W, t, t < SK1 ? 'pile' : 'fly'); W.sheet.visible = after; W.pencil.visible = !after; W.pencil.position.set(0.35, 1.21, 0.2); W.pencil.rotation.y = 0.6;
    if (!after) { h.setFace('worried'); h.head.rotation.x = -0.35 + 0.05 * Math.sin(t * 3); h.armL.rotation.x = -2.6; h.armL.rotation.z = -0.4; }  // facepalm-ish
    else { h.setFace('happy'); h.armL.rotation.x = h.armR.rotation.x = -2.9; h.armL.rotation.z = 0.5; h.armR.rotation.z = -0.5; h.torso.rotation.x = -0.15; }
    if (t > SK1 - 0.25 && t < SK1 + 0.3) { holdUp(h, 1); press(W, t, SK1); }
    W.shake = 0.012 * imp(t, SK1, 6);
    const u = ease(t, C.hw, C.line);
    cam(W, mixv(add(TB, [3.4, 2.5, -2.4]), add(TB, [2.9, 2.4, -2.0]), u), add(TB, [-0.25, 1.85, 0.45]), 54, {raw: true});
  },
  // the line is SO long... skip, and he's at the front with a cone
  line(W, t) {
    env(W, 'sunny', IC, 8); chickens(W, t, 3, [IC[0] - 3, 0, IC[2] + 2], 3); parts(W, t);
    const zip = sat(t, SK2, SK2 + 0.38);
    people(W, t, 'line', {zip});
    const done = t > SK2 + 0.3, end = LINE(NPEOPLE), front = LINE(0);
    const h = hero(W, t, done ? front : end, Math.PI); remoteIn(W);
    if (!done) { h.setFace('worried'); h.legR.rotation.x = -0.25 * Math.max(0, Math.sin(t * 8)); h.head.rotation.z = 0.2 * Math.sin(t * 1.5); h.root.rotation.y = Math.PI - 0.5; }
    else { h.setFace('happy'); W.myCone.visible = true; h.armL.rotation.x = -1.9; h.armL.rotation.z = 0.35; h.root.rotation.y = Math.PI * 0.62; }
    if (t > SK2 - 0.25 && t < SK2 + 0.3) { holdUp(h, 1); press(W, t, SK2); }
    const k = ease(t, SK2 + 0.25, SK2 + 0.5);
    cam(W, mixv(add(end, [1.7, 2.1, 3.4]), add(front, [3.2, 2.0, 1.2]), k), mixv(add(LINE(4), [0, 1.5, 0]), add(front, [0, 1.5, 0]), k), 56, {raw: true});
  },
  // a broccoli the size of a tree
  broc(W, t) {
    env(W, 'sunny', TB, 6); chickens(W, t, 3, [0, 0, 0], 5); parts(W, t);
    const h = hero(W, t, [0, 0, 0], 0); sitAt(W, t, h); remoteIn(W);
    W.plate.visible = true; const gone = t > SK3 + 0.15;
    W.broc.visible = !gone; W.broc.scale.setScalar(3.4 + 0.1 * Math.sin(t * 2));
    if (!gone) { h.setFace('worried'); h.torso.rotation.x = -0.25; h.head.rotation.x = -0.4; h.armL.rotation.x = -1.4; h.armL.rotation.z = -0.6; }
    else { h.setFace('happy'); h.armL.rotation.x = -0.4; h.armL.rotation.z = 0.2; h.torso.rotation.x = -0.1; h.body.position.y = 0.03 * Math.sin(t * 8); }
    if (t > SK3 - 0.25 && t < SK3 + 0.3) { holdUp(h, 1); press(W, t, SK3); }
    W.shake = 0.012 * imp(t, SK3, 6);
    const u = ease(t, C.broc, C.mont);
    cam(W, mixv(add(TB, [-3.6, 2.3, -1.6]), add(TB, [-3.1, 2.2, -1.2]), u), add(TB, [0.05, 2.1, 0.45]), 56, {raw: true});
  },
  // he skips everything: days fly, the calendar flips, he grows up and old
  mont(W, t) {
    const k = sat(t, M0, M1), ang = 0.35 + k * Math.PI * 2 * 5.2; W.cal.visible = true;
    spinSky(W, ang, HP, 10); chickens(W, t, 6, [0, 0, 0], 5); parts(W, t);
    people(W, t, 'zoom');
    const a = age(t), h = hero(W, t, HP, 0.35); remoteIn(W);
    const beat = MW.reduce((n, w) => (t > w - 0.06 ? n + 1 : n), 0);
    holdUp(h, 1); press(W, t, MW[Math.max(0, beat - 1)] - 0.02);
    h.setFace(a < 0.5 ? 'happy' : 'smile');
    // the calendar flips on each word
    const pi = clamp(beat - 1, 0, 4); W.calPageMat.map = W.calPages[Math.min(4, pi)];
    const T = MW[pi], fk = sat(t, T - 0.06, T + 0.16);
    W.calFlip.visible = beat > 0 && fk < 1; W.calFlipMat.map = W.calPages[Math.max(0, pi - 1)]; W.calFlip.rotation.x = -fk * Math.PI * 0.95;
    W.shake = 0.006;
    const o = 0.6 + k * 1.1;
    cam(W, add(HP, [Math.sin(o) * 6.4 + 0.4, 2.2 + k * 0.6, Math.cos(o) * 6.4]), add(HP, [0.7, 1.6, 0]), 54, {raw: true});
  },
  // he walks up to a real mirror...
  mirror(W, t) {
    env(W, 'sunny', MR, 6); parts(W, t);
    const k = ease(t, C.mirror, C.beard), d = lerp(2.6, 1.15, k);
    const h = hero(W, t, [MR[0] - 0.3, 0, MR[2] + d], Math.PI); h.walk(t * 0.8, 0.8 * (1 - k)); h.setFace('neutral');
    cam(W, [MR[0] + 2.2, 2.3, MR[2] + d + 2.6], [MR[0] - 0.3, 1.7, MR[2] + 0.2], 52, {raw: true});
  },
  // ...and the reflection has a grandpa beard: over his shoulder into the glass
  beard(W, t) {
    env(W, 'sunny', MR, 6);
    const h = hero(W, t, [MR[0] - 0.3, 0, MR[2] + 1.15], Math.PI); h.setFace(t > BEARD ? 'surprised' : 'neutral');
    const r = ease(t, BEARD, BEARD + 0.25);
    h.armL.rotation.x = h.armR.rotation.x = -1.2 * r; h.armL.rotation.z = -0.5 * r; h.armR.rotation.z = 0.5 * r;
    W.shake = 0.01 * imp(t, BEARD, 6);
    const u = ease(t, C.beard, C.knees);
    cam(W, mixv([MR[0] + 2.2, 2.2, MR[2] + 3.5], [MR[0] + 1.9, 2.15, MR[2] + 3.1], u), [MR[0] - 0.3, 1.75, MR[2] + 0.1], 54, {raw: true});
  },
  // tilt down the glass: the beard goes all the way to his knees
  knees(W, t) {
    env(W, 'sunny', MR, 6);
    const h = hero(W, t, [MR[0] - 0.3, 0, MR[2] + 1.15], Math.PI); h.setFace('worried'); h.head.rotation.x = 0.3; h.armL.rotation.x = h.armR.rotation.x = -0.5;
    const u = ease(t, C.knees, C.leo);
    cam(W, [MR[0] + 1.9, 2.15, MR[2] + 3.1], mixv([MR[0] - 0.3, 1.75, MR[2] + 0.1], [MR[0] - 0.3, 0.85, MR[2] + 0.1], u), 54, {raw: true});
  },
  // thumbnail: a kid with a grandpa beard down to his knees, the skip remote held up
  thumb(W, t) {
    env(W, 'golden', HP, 6); parts(W, t); chickens(W, t, 3, [0, 0, 0], 5);
    const h = hero(W, t, [0, 0, 0], -0.15, {age: 1}); h.setFace('surprised'); remoteIn(W);
    holdUp(h, 1.05); h.armR.rotation.z = 0.35; h.armL.rotation.x = -0.4; h.armL.rotation.z = -0.5;
    W.remoteHand.drawScreen('SKIP|x9999', '#ffe03a');
    cam(W, [0.5, 2.0, 5.2], [0.2, 1.2, 0], 46, {raw: true});
  },
  // his best friend is a grown-up now: tie, briefcase, moustache, no time
  leo(W, t) {
    env(W, 'sunny', HP, 8); chickens(W, t, 3); parts(W, t); people(W, t, 'plaza');
    const h = hero(W, t, [-0.9, 0, 0.6], 0.9); h.setFace('happy'); h.armR.rotation.z = 2.4 + 0.3 * Math.sin(t * 10); remoteIn(W, false);
    const L = W.leo; L.root.visible = true; L.grown(true); L.root.scale.setScalar(1.3);
    const k = sat(t, C.leo, C.good), x = lerp(3.2, -0.4, k);
    place(L, [x, 0, -0.6], -Math.PI / 2 + 0.2); L.walk(t * 0.9, 0.9); L.setFace('neutral');
    L.armR.rotation.x = -1.5; L.armR.rotation.z = 0.6; L.head.rotation.x = 0.35; L.head.rotation.z = -0.15;    // checking his watch
    const tie = wt('leo', 'tie'); if (t > tie - 0.05) { L.head.rotation.x = 0; L.head.rotation.y = -0.7; L.setFace('smile'); }
    const u = ease(t, C.leo, C.good);
    cam(W, mixv([-0.5, 2.4, 6.2], [-0.2, 2.3, 5.4], u), [0.45, 1.9, -0.1], 52, {raw: true});
  },
  // he skipped the good parts too
  good(W, t) {
    const k = sat(t, C.good, C.rew);
    env(W, 'sunset', BN, 6); parts(W, t, 'leaves', {p: BN, col: '#e8a040'});
    const h = hero(W, t, [BN[0], 0, BN[2] + 0.1], 0, {age: 1}); h.sit(0); h.legL.rotation.x = h.legR.rotation.x = -Math.PI / 2;
    h.torso.rotation.x = 0.35; h.head.rotation.x = 0.4; h.setFace('worried'); h.armL.rotation.x = h.armR.rotation.x = -0.5; remoteIn(W);
    cam(W, mixv(add(BN, [0.6, 1.6, 4.6]), add(BN, [0.4, 1.65, 3.7]), smooth(k)), add(BN, [0, 1.6, 0]), 50, {raw: true});
  },
  // but there's one rewind left
  rew(W, t) {
    env(W, 'sunset', BN, 6);
    const h = hero(W, t, [BN[0], 0, BN[2] + 0.1], 0, {age: 1}); h.sit(0); h.legL.rotation.x = h.legR.rotation.x = -Math.PI / 2; h.setFace('surprised');
    holdUp(h, 0.85); h.head.rotation.x = 0.45; remoteIn(W);
    const blink = Math.floor(t * 4) % 2 === 0;
    W.remoteHand.drawScreen(blink ? 'REWIND|1 LEFT' : 'REWIND| ', '#7fc0ff'); W.remoteHand.pressRew(0.25 + 0.25 * Math.sin(t * 10));
    const r = wpos(W.remoteHand.rew), u = ease(t, C.rew, C.back);
    cam(W, add(r, mixv([0.45, 0.95, 0.75], [0.25, 0.62, 0.45], u)), add(r, [0, -0.2, -0.08]), 44, {near: 0.02, raw: true});
    W.dof = 1.4;
  },
  // REWIND: the days run backwards, the beard shrinks away
  back(W, t) {
    const k = sat(t, RP, R1), ang = 0.35 + (1 - smooth(k)) * Math.PI * 2 * 3;
    spinSky(W, ang, HP, 10); chickens(W, t, 5, [0, 0, 0], 5); parts(W, t);
    people(W, END - t * 1.3, 'zoom');
    const h = hero(W, t, HP, 0.35); holdUp(h, 1); remoteIn(W); press(W, t, RP + 0.02, true);
    W.remoteHand.drawScreen('<<<', '#7fc0ff'); h.setFace(k < 0.85 ? 'surprised' : 'happy');
    W.shake = 0.008;
    const o = 2.2 - k * 1.5;
    cam(W, add(HP, [Math.sin(o) * 4.6, 1.9, Math.cos(o) * 4.6]), add(HP, [0, 1.6, 0]), 54, {raw: true});
  },
  // the homework (done properly) and the broccoli (eaten... mostly)
  did(W, t) {
    env(W, 'golden', TB, 6); chickens(W, t, 3, [0, 0, 0], 5); parts(W, t);
    const h = hero(W, t, [0, 0, 0], 0, {age: 0}); sitAt(W, t, h);
    if (t < ATE - 0.1) {
      papers(W, t, 'small'); W.pencil.visible = true; h.setFace('smile');
      h.armR.add(W.pencil); W.pencil.position.set(0.05, -0.75, 0.15); W.pencil.rotation.set(0.4, 0, 0);
      h.armR.rotation.x = -1.1 + 0.08 * Math.sin(t * 30); h.armR.rotation.z = 0.25 + 0.1 * Math.sin(t * 17); h.head.rotation.x = 0.3;
    } else {
      W.plate.visible = true; W.broc.scale.setScalar(1.2);
      const bite = sat(t, ATE + 0.3, ATE + 0.7); W.florets.forEach((f, i) => { f.visible = i >= Math.round(bite * 3); });
      h.setFace(bite > 0.3 ? 'worried' : 'neutral'); h.armR.rotation.x = -1.6 + 0.4 * Math.sin(sat(t, ATE, ATE + 0.7) * Math.PI);
      h.head.rotation.x = 0.15; h.body.position.y = 0.02 * Math.sin(t * 20) * bite;
    }
    const u = ease(t, C.did, C.mostly);
    cam(W, mixv(add(TB, [-2.6, 2.3, -2.6]), add(TB, [-2.2, 2.2, -2.2]), u), add(TB, [0.1, 1.85, 0.6]), 52, {raw: true});
  },
  // "mostly": under the table, Biscuit is eating what he sneaks down
  mostly(W, t) {
    env(W, 'golden', TB, 6); parts(W, t);
    const h = hero(W, t, [0, 0, 0], 0, {age: 0}); sitAt(W, t, h); h.setFace('smile');
    W.plate.visible = true; W.broc.scale.setScalar(1.2); W.florets.forEach((f, i) => { f.visible = i >= 3; });
    h.armL.rotation.x = -0.2; h.armL.rotation.z = -0.5;                         // hand down under the table
    const d = dogAt(W, t, [TB[0] - 0.55, 0, TB[2] + 0.45], 0.5, 'sit'); d.head.rotation.x = -0.3 + 0.25 * Math.max(0, Math.sin(t * 12)); d.root.scale.setScalar(1.0);
    // a floret dropping into his mouth
    const fall = sat(t, DROP, DROP + 0.35), fp = [TB[0] - 0.6, lerp(0.9, 0.75, fall), TB[2] + 0.72];
    W.parts.set(0, fp[0], fp[1], fp[2], fall < 1 ? 0.09 : 0.001, t); W.partsMat.color.set('#3fa652');
    cam(W, [TB[0] - 2.7, 1.15, TB[2] + 4.3], [TB[0] - 0.5, 0.8, TB[2] + 0.5], 48, {raw: true});
  },
  // waiting in line with Leo: the best laugh of their lives
  wait(W, t) {
    env(W, 'golden', IC, 8); chickens(W, t, 3, [IC[0] - 2.5, 0, IC[2] + 4], 2); parts(W, t, 'motes', {p: IC, col: '#fff2c0'});
    people(W, t, 'line', {chat: true});
    W.people.slice(4).forEach((a) => { a.root.visible = false; });
    const h = hero(W, t, add(LINE(4), [-0.85, 0, 0]), 0.75, {age: 0});
    const L = W.leo; L.root.visible = true; place(L, add(LINE(4), [0.85, 0, 0.1]), -0.75); L.idle(t);
    const lk = ease(t, LAUGH - 0.1, LAUGH + 0.2);
    for (const [a, ph] of [[h, 0], [L, 0.6]]) {
      a.setFace(t > LAUGH - 0.1 ? 'happy' : 'smile');
      a.body.position.y = 0.06 * lk * Math.abs(Math.sin(t * 14 + ph)); a.torso.rotation.x = 0.25 * lk * (0.6 + 0.4 * Math.sin(t * 7 + ph));
      a.armL.rotation.x = -0.8 * lk; a.armR.rotation.x = -0.8 * lk; a.armL.rotation.z = 0.3 * lk; a.armR.rotation.z = -0.3 * lk;
    }
    if (t < LAUGH - 0.1) { L.armR.rotation.x = -1.6 + 0.4 * Math.sin(t * 9); L.head.rotation.y = 0.3; }   // Leo telling a joke
    dogAt(W, t, add(LINE(4), [0.05, 0, 1.0]), 0.2, 'sit');
    const u = ease(t, C.wait, C.lesson);
    cam(W, mixv(add(LINE(4), [-0.5, 2.2, 6.4]), add(LINE(4), [-0.2, 2.1, 5.3]), u), add(LINE(4), [0.0, 1.6, 0]), 50, {raw: true});
  },
  // the lesson: crane up and back over the warm plaza
  lesson(W, t) {
    env(W, 'golden', IC, 12); chickens(W, t, 4, [IC[0] - 3, 0, IC[2] + 4], 3); parts(W, t, 'motes', {p: IC, col: '#fff2c0'});
    people(W, t, 'line', {chat: true}); W.people.slice(4).forEach((a) => { a.root.visible = false; });
    const h = hero(W, t, add(LINE(4), [-0.85, 0, 0]), 0.75, {age: 0}); h.setFace('happy');
    const L = W.leo; L.root.visible = true; place(L, add(LINE(4), [0.85, 0, 0.1]), -0.75); L.idle(t); L.setFace('happy');
    for (const [a, ph] of [[h, 0], [L, 0.6]]) { a.body.position.y = 0.04 * Math.abs(Math.sin(t * 12 + ph)); a.torso.rotation.x = 0.12 * Math.sin(t * 6 + ph); }
    dogAt(W, t, add(LINE(4), [0.05, 0, 1.0]), 0.2, 'sit');
    const u = ease(t, C.lesson, C.throw);
    cam(W, mixv(add(LINE(4), [-0.2, 2.1, 5.3]), add(LINE(4), [1.4, 6.2, 9.6]), u), mixv(add(LINE(4), [0, 1.7, 0]), add(LINE(4), [0.5, 0.8, -1.5]), u), 50, {raw: true});
  },
  // he tosses the remote over his shoulder
  throw(W, t) {
    env(W, 'golden', HP, 8); chickens(W, t, 3); parts(W, t);
    const h = hero(W, t, HP, 0.4, {age: 0}); h.setFace('smile');
    const L = W.leo; L.root.visible = true; place(L, add(HP, [1.5, 0, 0.3]), -0.4); L.idle(t); L.setFace('smile');
    const k = sat(t, THROW - 0.25, THROW); h.armR.rotation.x = lerp(-0.2, -2.8, smooth(k)); h.armR.rotation.z = 0.2;
    const fl = sat(t, THROW, THROW + 0.9);
    if (t < THROW) remoteIn(W);
    else {
      const R = W.remote; R.g.visible = true; const p0 = add(HP, [0.5, 2.5, -0.2]), p1 = RS;
      R.g.position.set(lerp(p0[0], p1[0], fl), lerp(p0[1], p1[1], fl) + 2.2 * Math.sin(fl * Math.PI), lerp(p0[2], p1[2], fl)); R.g.rotation.set(fl * 9, fl * 4, 0);
      if (fl >= 1) R.g.rotation.set(0, 0.6, 0);
    }
    const u = ease(t, C.throw, C.dog);
    cam(W, mixv(add(HP, [0.6, 1.9, 4.4]), add(HP, [-0.4, 2.2, 3.6]), u), mixv(add(HP, [0.4, 1.8, 0]), [-2.0, 0.8, -1.0], ease(t, THROW, THROW + 0.9)), 54, {raw: true});
  },
  // the dog found it
  dog(W, t) {
    env(W, 'golden', RS, 6); chickens(W, t, 2, [-5, 0, -3], 2); parts(W, t, 'poof', {T: DP + 0.12, p: add(DE, [-0.2, 0.3, 0]), s: 1.6, col: '#ffffff'});
    const R = W.remote; R.g.visible = true; R.g.position.set(RS[0], RS[1], RS[2]); R.g.rotation.set(0, 0.6, 0);
    const pk = t > DP - 0.08 && t < DP + 0.25 ? 1 : 0; R.press(pk); R.glowMat.opacity = 0.2 + 0.3 * pk;
    const a = sat(t, C.dog, DP - 0.5), p = mixv([1.2, 0, -1.6], DE, smooth(a));
    const d = dogAt(W, t, p, -1.95, a < 1 ? 'walk' : 'stand');
    if (a >= 1) { d.head.rotation.x = 0.4 + 0.15 * Math.sin(t * 14); d.legs[0].rotation.x = -0.9 * Math.sin(sat(t, DP - 0.3, DP + 0.1) * Math.PI); }
    W.shake = 0.02 * imp(t, DP + 0.12, 5);
    cam(W, [-4.0, 1.2, 0.6], [-1.6, 0.45, -1.2], 50, {raw: true});
  },
  // Biscuit is a grandpa now
  gpa(W, t) {
    env(W, 'golden', RS, 6); parts(W, t, 'poof', {T: DP + 0.12, p: add(DE, [-0.2, 0.3, 0]), s: 1.6, col: '#ffffff'});
    const R = W.remote; R.g.visible = true; R.g.position.set(RS[0], RS[1], RS[2]); R.g.rotation.set(0, 0.6, 0);
    const d = dogAt(W, t, DE, -1.2, 'old'); d.old.visible = true; d.cane.visible = true; d.tongue.visible = false;
    d.body.rotation.z = 0.04 * Math.sin(t * 2.5); d.head.rotation.x = 0.12; d.body.position.y = -0.04;
    d.legs.forEach((l, i) => { l.rotation.x = 0.06 * Math.sin(t * 18 + i); });            // wobbly old legs
    // the boys, frozen in shock behind
    const h = hero(W, t, [-0.3, 0, -1.9], -1.7, {age: 0}); h.setFace('surprised'); h.armL.rotation.x = h.armR.rotation.x = -0.5;
    const L = W.leo; L.root.visible = true; place(L, [-0.4, 0, -0.1], -1.4); L.idle(t); L.setFace('surprised'); L.head.rotation.x = 0.2;
    const u = ease(t, C.gpa, END);
    cam(W, mixv([-5.0, 1.3, 0.2], [-4.4, 1.15, -0.1], u), [-1.4, 1.0, -1.0], 52, {raw: true});
  },
};

const _l = new THREE.Vector3();
export function update(W, camera, t, pose = null) {
  t = clamp(t, 0, END - 0.001);
  reset(W); W.grassTime.value = t;
  if (W.pencil.parent !== W.papers[0].parent) { W.papers[0].parent.add(W.pencil); }
  SHOT[pose || shotAt(t)](W, t);
  const c = W.cam;
  if (!c.raw) {
    const dd = Math.hypot(c.p[0] - c.l[0], c.p[1] - c.l[1], c.p[2] - c.l[2]);
    c.l = [c.l[0], c.l[1] - 0.09 * dd, c.l[2]];
  }
  camera.position.set(c.p[0], c.p[1], c.p[2]);
  if (W.shake > 0) { camera.position.x += Math.sin(t * 97) * W.shake; camera.position.y += Math.sin(t * 131 + 1) * W.shake * 0.8; }
  camera.up.set(0, 1, 0); camera.lookAt(_l.set(c.l[0], c.l[1], c.l[2]));
  // a tree or bush the lens is about to pass through steps aside
  for (const o of W.occluders) o.g.visible = Math.hypot(camera.position.x - o.x, camera.position.z - o.z) > o.r;
  if (c.roll) camera.rotateZ(c.roll);
  camera.fov = c.fov; camera.near = c.near; camera.far = 600;
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  if (W.focus == null) W.focus = Math.hypot(c.p[0] - c.l[0], c.p[1] - c.l[1], c.p[2] - c.l[2]);
  for (const a of [W.hero, W.refl, W.leo]) if (a.root.visible) a.applyFace(t);
  W.ch.commit(); W.parts.commit();
}
