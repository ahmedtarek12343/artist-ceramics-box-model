// Everything that changes over time. Driven only by t (seconds); every frame starts from a clean reset.
// All cuts and beats come from the narration timing in sentence_times.json.
import * as THREE from 'three';
import {clamp, lerp, sat, smooth, ease, outBack, rng} from './kit.js';
import {CAP_Y, CAP_H, NCH, NPART, CLONES} from './world.js';
import times from './sentence_times.json';

const S = Object.fromEntries(times.sentences.map((s) => [s.id, s]));
const wt = (id, w) => S[id].words.find((x) => x.w.toLowerCase().startsWith(w)).t;
export const END = times.duration;

// ---- the presses ----
const P1 = wt('p1', 'pressed') + 0.14, P2 = wt('p2', 'pressed') + 0.14;
const P3 = wt('p3', 'again') + 0.2, P4 = wt('p4', 'again') + 0.24, P5 = wt('p5', 'again') + 0.27;
const M0 = wt('forty', 'forty'), M1 = S.crack.start - 0.1, NM = 40;
const MP = Array.from({length: NM}, (_, i) => M0 + 0.05 + (i + 0.5) / NM * (M1 - M0 - 0.08));
const PL = wt('last', 'time') + 0.31;
export const PRESSES = [P1, P2, P3, P4, P5, ...MP, PL];
const MSTATES = ['disco', 'bighead', 'snow', 'giantch', 'flip', 'duckzilla', 'water', 'flat', 'buttons', 'night', 'all'];
const MDT = (M1 - M0) / MSTATES.length;
const TL = wt('moon', 'fell') + 0.28;            // the moon lands, right as the word ends

// ---- cuts ----
export const C = {
  sign: 0, p1: S.p1.start - 0.06, chick: S.chick.start - 0.2, p2: S.p2.start - 0.08, giant: S.giant.start - 0.22, p3: S.p3.start - 0.14,
  lava: P3 + 0.2, p4: S.p4.start - 0.06, grav: P4 + 0.22, p5: S.p5.start - 0.12, clone: P5 + 0.22, duckA: S.duck.start - 0.12,
  duckB: wt('duck', 'ran') + 0.05, quack: S.quack.start - 0.06, forty: S.forty.start - 0.1, mont: M0, crack: M1, moon: S.moon.start - 0.18,
  quit: S.quit.start - 0.2, quiet: S.quiet.start - 0.3, last: S.last.start - 0.12, reborn: PL + 0.4, button: S.button.start - 0.12, new: S.new.start - 0.2,
};
const ORDER = Object.entries(C).sort((a, b) => a[1] - b[1]);
export const EV = {P1, P2, P3, P4, P5, M0, M1, PL, TL, MDT, thunder: C.crack + 0.12, wake: S.woke.start};

export function counter(t) {
  if (t >= C.reborn) return {n: 0, since: 9, show: t > S.woke.start + 0.5};
  let n = 0, last = -9;
  for (const p of PRESSES) if (p <= t) { n++; last = p; }
  return {n, since: t - last, show: t > 0.25 && t < PL + 0.2};
}
// white / colour flashes drawn over the picture
export function flash(t) {
  let a = 0;
  for (const p of [P1, P2, P3, P4, P5]) if (t >= p) a = Math.max(a, 0.4 * Math.exp(-(t - p) * 13));
  if (t >= M0 && t < M1) a = Math.max(a, 0.3 * Math.exp(-((t - M0) % MDT) * 22));
  for (const [T, k] of [[EV.thunder, 0.85], [EV.thunder + 0.42, 0.45], [TL, 0.55]]) if (t >= T) a = Math.max(a, k * Math.exp(-(t - T) * 9));
  if (t >= PL) a = Math.max(a, sat(t, PL, PL + 0.22) * (1 - ease(t, S.woke.start - 0.1, S.woke.start + 0.55)));
  return a;
}

// ---- moods ----
const MOODS = {
  sunny: {top: '#2f7fe6', bot: '#bfe9ff', fog: '#cfeaff', near: 40, far: 210, sun: '#fff3d6', sunI: 2.6, hs: '#e6f0ff', hg: '#b4d49a', hI: 1.25, ground: '#6fcf5c', cloud: '#ffffff'},
  lava: {top: '#3a0d10', bot: '#ff7a2a', fog: '#b8401c', near: 16, far: 95, sun: '#ffb070', sunI: 1.5, hs: '#ffa060', hg: '#ff5a10', hI: 1.9, ground: '#ff5a1a', cloud: '#5a2a2a'},
  space: {top: '#2a1a7a', bot: '#ff9ae0', fog: '#dcb0ff', near: 40, far: 200, sun: '#ffffff', sunI: 2.3, hs: '#ead6ff', hg: '#8a7ad0', hI: 1.35, ground: '#7ad88a', cloud: '#ffd9f5'},
  clone: {top: '#ff8a2a', bot: '#ffeeb0', fog: '#ffe4b4', near: 40, far: 200, sun: '#fff0d0', sunI: 2.6, hs: '#fff0d6', hg: '#d09a50', hI: 1.3, ground: '#ffb648', cloud: '#fff6e0'},
  dark: {top: '#0e0824', bot: '#5a2a72', fog: '#3a2056', near: 34, far: 200, sun: '#c2b2ff', sunI: 1.6, hs: '#9a88e0', hg: '#40345c', hI: 1.15, ground: '#4f7a5c', cloud: '#3a2a5a'},
  dusk: {top: '#0a0820', bot: '#3a2a5e', fog: '#261c44', near: 30, far: 190, sun: '#9a92e0', sunI: 1.15, hs: '#7f74c8', hg: '#30284a', hI: 0.95, ground: '#3f5f50', cloud: '#2c2248'},
  disco: {top: '#ff2fb0', bot: '#ffe95a', fog: '#ff9ad0', near: 40, far: 200, sun: '#ffffff', sunI: 2.6, hs: '#ffd0f0', hg: '#7a3aff', hI: 1.5, ground: '#7a3aff', cloud: '#fff06a'},
  snow: {top: '#8fbcea', bot: '#f4fbff', fog: '#eef6ff', near: 14, far: 90, sun: '#ffffff', sunI: 2.2, hs: '#ffffff', hg: '#c0d8f0', hI: 1.6, ground: '#f6fbff', cloud: '#ffffff'},
  green: {top: '#18a04a', bot: '#eaff7a', fog: '#c8f08a', near: 40, far: 200, sun: '#ffffd0', sunI: 2.5, hs: '#f0ffd0', hg: '#ff6fb0', hI: 1.4, ground: '#ff6fb0', cloud: '#ffffff'},
  red: {top: '#a0001c', bot: '#ff9a8a', fog: '#e06a5a', near: 40, far: 200, sun: '#ffe0d0', sunI: 2.4, hs: '#ffd0c0', hg: '#402020', hI: 1.3, ground: '#2a2a32', cloud: '#ffd0c0'},
  duckz: {top: '#ff7a1a', bot: '#ffe66a', fog: '#ffc060', near: 40, far: 200, sun: '#fff0c0', sunI: 2.5, hs: '#fff0c0', hg: '#a06a2a', hI: 1.3, ground: '#9a6a34', cloud: '#fff6c0'},
  water: {top: '#0a3a8a', bot: '#3ad0e0', fog: '#1a86c8', near: 3, far: 30, sun: '#c0f0ff', sunI: 2.0, hs: '#a0e0ff', hg: '#2060a0', hI: 1.6, ground: '#e8d9a0', cloud: '#a0e0ff'},
  pink: {top: '#ff6fb0', bot: '#fff0f8', fog: '#ffd0e8', near: 40, far: 200, sun: '#ffffff', sunI: 2.5, hs: '#ffffff', hg: '#ff9ac8', hI: 1.4, ground: '#fff06a', cloud: '#ffffff'},
  night: {top: '#04041a', bot: '#2a2a70', fog: '#1a1a48', near: 40, far: 220, sun: '#c0c8ff', sunI: 1.6, hs: '#8088d0', hg: '#202040', hI: 1.1, ground: '#3a5a4a', cloud: '#30306a'},
};
function env(W, name, focus = [0, 0, 0]) {
  const m = MOODS[name];
  W.skyMat.uniforms.top.value.set(m.top); W.skyMat.uniforms.bot.value.set(m.bot);
  W.scene.fog.color.set(m.fog); W.scene.fog.near = m.near; W.scene.fog.far = m.far;
  W.sun.color.set(m.sun); W.sun.intensity = m.sunI; W.hemi.color.set(m.hs); W.hemi.groundColor.set(m.hg); W.hemi.intensity = m.hI;
  W.groundMat.color.set(m.ground); W.cloudMat.color.set(m.cloud);
  W.sun.target.position.set(focus[0], focus[1], focus[2]); W.sun.position.set(focus[0] - 14, focus[1] + 30, focus[2] + 20); W.sun.target.updateMatrixWorld();
}

// ---- small helpers ----
const mixv = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const place = (a, x, y, z, ry = 0) => { a.root.position.set(x, y, z); a.root.rotation.y = ry; };
const imp = (t, T, k = 9) => (t >= T ? Math.exp(-(t - T) * k) : 0);
const cam = (W, p, l, fov = 50, roll = 0) => { W.cam = {p, l, fov, roll}; };
const H0 = [-0.9, 0, -0.3], HR = 1.25;       // where he stands at the button, and which way he faces
const DUCK = [1.5, 0, 0.9];
const MS = [6.5, 0, -11];                    // where the moon lands
const HEAD_Y = 2.44;
const PR = (() => { const r = rng(909); return Array.from({length: NPART}, () => [r(), r(), r(), r()]); })();
const CH = (() => {
  const r = rng(77), out = [];
  for (let i = 0; i < NCH; i++) {
    let x, z;
    do { const a = r() * Math.PI * 2, d = 1.9 + r() * 8.5; x = Math.sin(a) * d; z = Math.cos(a) * d * 0.8 - 0.8; } while (Math.hypot(x + 0.9, z + 0.3) < 1.3 || z > 4.8 || (Math.abs(z - 1.6) < 1.3 && x > 0.6 && x < 4));
    out.push({x, z, tau: r() * 1.3, ph: r() * 6.28, yaw: r() * 6.28, sp: 0.6 + r() * 0.8, h: 1.5 + r() * 7});
  }
  out[0].tau = 0; out[1].tau = 0.1; out[2].tau = 0.22;
  return out;
})();

function slam(h, t, T, wind = 0.26, left = true, hold = 0.4) {
  if (t < T - wind || t > T + hold + 0.35) return;
  const a = left ? h.armL : h.armR, sg = left ? 1 : -1;
  let rx, k;
  if (t < T) { const u = smooth((t - (T - wind)) / wind); rx = -3.0 * u; k = u; h.torso.rotation.x = -0.14 * u; }
  else { const u = sat(t, T, T + 0.045), back = ease(t, T + hold, T + hold + 0.35); rx = lerp(lerp(-3.0, -1.42, u), 0, back); k = 1 - back; h.torso.rotation.x = lerp(lerp(-0.14, 0.34, u), 0, back); }
  a.rotation.x = rx; a.rotation.z = sg * 0.6 * k;
}
function heroStand(W, t) { const h = W.hero; place(h, H0[0], 0, H0[2], HR); h.idle(t); return h; }

// ---- chickens ----
function chGround(c, t, hop = 0.12, speed = 1) {
  const a = c.yaw + t * c.sp * 0.9 * speed;
  return {x: c.x + Math.sin(a) * 0.45, z: c.z + Math.cos(a) * 0.45, y: Math.abs(Math.sin(t * 7 * speed + c.ph)) * hop, ry: a + Math.PI / 2};
}
function chickens(W, t, mode, o = {}) {
  const hair = t >= C.clone && t < C.reborn;
  W.ch.comb.visible = !hair; for (const m of W.ch.hair) m.visible = hair;
  for (let i = 0; i < NCH - 1; i++) {
    const c = CH[i]; let p = null;
    if (mode === 'rain') {
      const s = t - (o.T0 + c.tau), fall = 0.62;
      if (s >= 0 && s < fall) { const u = s / fall; p = {x: c.x, z: c.z, y: 16 * (1 - u * u), ry: c.yaw + s * 9, rx: s * 11, rz: s * 6}; }
      else if (s >= fall) {
        const b = s - fall, k = sat(b, 0.5, 0.9); p = chGround(c, t);
        p.y = Math.abs(Math.sin(b * Math.PI / 0.36)) * 1.5 * Math.exp(-b * 3.2) + p.y * k; p.x = lerp(c.x, p.x, k); p.z = lerp(c.z, p.z, k);
        p.sy = 1 - 0.35 * Math.exp(-b * 14);
      }
    } else if (mode === 'ground') p = chGround(c, t);
    else if (mode === 'panic') p = chGround(c, t, 0.55, 2.6);
    else if (mode === 'float') { const u = o.u; p = chGround(c, t, 0.05, 0.3); p.y += c.h * 0.75 * u + Math.sin(t * 1.3 + c.ph) * 0.25 * u; p.rx = (t * c.sp + c.ph) * u; p.rz = (t * 0.7 * c.sp) * u; }
    else if (mode === 'face') { p = chGround(c, t, 0.2, 0.01); p.ry = Math.atan2(o.look[0] - p.x, o.look[2] - p.z); if (o.lane && p.z > -0.6 && p.x > -0.4) p = null; }
    else if (mode === 'look') { p = chGround(c, t, 0, 0.01); p.ry = c.yaw; p.rx = -0.55; p.y += (o.hop || 0) * (0.6 + c.sp * 0.6); }
    else if (mode === 'still') { p = chGround(c, C.quiet, 0, 0.01); p.ry = Math.atan2(-p.x, -p.z); }
    else if (mode === 'swim') { p = chGround(c, t, 0, 0.6); p.y = 0.6 + c.h * 0.55 + Math.sin(t * 3 + c.ph) * 0.2; p.rx = -0.3; }
    else if (mode === 'giantch') {
      if (i < 7) { const a = -1.5 + i * 0.5; p = {x: Math.sin(a) * 10.5, z: -Math.cos(a) * 8.5 - 1, y: 0, s: 7}; p.ry = Math.atan2(-p.x, -p.z); p.rx = 0.25 + Math.sin(t * 20 + i) * 0.06; }
      else p = chGround(c, t);
    }
    if (mode === 'lava' ) {
      if (i < 3) p = {x: o.st[0] + Math.sin(t * 5 + i * 2) * 0.05 * i, z: o.st[2], y: i * 0.88, ry: 0.5 + i * 2.1, s: 1.3};
      else p = chGround(c, t, 0.6, 2.8);
    }
    if (!p) W.ch.set(i, 0, -60, 0, 0, 0, 0, 0.001);
    else W.ch.set(i, p.x, p.y, p.z, p.ry || 0, p.rx || 0, p.rz || 0, p.s || 1, p.sy || 1);
  }
}
const headChicken = (W, x, y, z, ry, s = 1, sy = 1) => W.ch.set(NCH - 1, x, y, z, ry, 0, 0, s, sy);

// ---- particles ----
function parts(W, t, mode, o = {}) {
  const P = W.parts;
  const col = {embers: '#ffd84a', snow: '#ffffff', bubbles: '#c8f6ff', buttons: '#ee2a1e', dust: '#d8d0e4', stomp: '#f0e8d4'}[mode];
  W.partsMat.color.set(col);
  for (let i = 0; i < NPART; i++) {
    const r = PR[i];
    if (mode === 'embers') { const u = (t * (0.5 + r[0] * 0.6) + r[1]) % 1; P.set(i, r[2] * 26 - 13, u * 4.5, r[3] * 20 - 13, 0.11 * (1 - u), t * 3 + i); }
    else if (mode === 'snow') { const u = (t * (0.9 + r[0] * 0.5) + r[1]) % 1; P.set(i, r[2] * 12 - 6 + Math.sin(t * 2 + i) * 0.2, 8 - u * 8, r[3] * 11 - 6, 0.08); }
    else if (mode === 'bubbles') { const u = (t * (0.6 + r[0] * 0.5) + r[1]) % 1; P.set(i, r[2] * 12 - 6, u * 8, r[3] * 11 - 6, 0.1 + r[0] * 0.08); }
    else if (mode === 'buttons') { const u = (t * (1.5 + r[0]) + r[1]) % 1; P.set(i, r[2] * 14 - 7, 10 - u * 10, r[3] * 12 - 8, 0.34, t * 6 + i); }
    else if (mode === 'dust' || mode === 'stomp') {
      const dt = o.dt, big = mode === 'dust';
      if (dt < 0 || dt > 1.5 || (!big && i > 70)) { P.set(i, 0, -60, 0, 0.001); continue; }
      const a = r[0] * 6.283, v = (big ? 7 : 3) + r[1] * (big ? 16 : 7), k = 1 - Math.exp(-dt * 3);
      P.set(i, o.at[0] + Math.cos(a) * v * k * 0.5, Math.max(0.1, (big ? 9 : 4) * r[2] * dt - 7 * dt * dt + 0.3), o.at[2] + Math.sin(a) * v * k * 0.5, (big ? 0.7 : 0.3) * (0.5 + r[3]) * (1 - dt / 1.5), dt * 4 + i);
    }
  }
}
const noParts = (W) => { for (let i = 0; i < NPART; i++) W.parts.set(i, 0, -60, 0, 0.001); };

// ---- clones ----
function clones(W, t, mode, look = [0, 1, 6], hop = 0) {
  const on = t >= C.clone && t < C.reborn;
  W.clones.forEach((a, i) => {
    if (!on) { a.root.visible = false; return; }
    const [x, z] = CLONES[i];
    a.reset(); a.root.position.set(x, hop * (0.5 + (i % 3) * 0.3), z);
    a.root.rotation.y = Math.atan2(look[0] - x, look[2] - z);
    if (mode === 'pop') {
      const s = outBack(sat(t, C.clone + 0.04 + i * 0.03, C.clone + 0.24 + i * 0.03)); a.root.scale.setScalar(Math.max(0.001, s));
      a.setFace('happy'); a.armR.rotation.z = 2.5 + Math.sin(t * 13 + i) * 0.4; a.body.position.y = Math.abs(Math.sin(t * 9 + i)) * 0.14;
    } else if (mode === 'dance') {
      a.setFace('happy'); const b = Math.sin(t * 16 + i * 1.3);
      a.armL.rotation.z = -1.9 - b * 0.7; a.armR.rotation.z = 1.9 - b * 0.7; a.body.position.y = Math.abs(b) * 0.2; a.root.rotation.y += b * 0.3;
    } else if (mode === 'up') { a.setFace('surprised'); a.head.rotation.x = -0.6; a.idle(t + i); }
    else if (mode === 'still') { a.setFace('neutral'); }
    else { a.setFace('smile'); a.idle(t + i); }
    a.applyFace(t + i * 0.7);
  });
}

// ---- the town ----
function town(W, t, mode = 'base', u = 0) {
  const faces = t >= C.clone && t < C.reborn;
  W.houses.forEach((h, i) => {
    h.g.position.set(h.x, 0, h.z); h.g.rotation.set(0, h.ry, 0); h.g.scale.set(1, 1, 1);
    h.face.visible = faces; h.hair.visible = faces; h.deco.visible = !faces;
    if (mode === 'lava') { h.g.position.y = -(1.6 + (i % 3) * 0.5) * u; h.g.rotation.z = Math.sin(h.ph) * 0.28 * u; h.g.rotation.x = Math.cos(h.ph) * 0.18 * u; }
    if (mode === 'float') { h.g.position.y = (2.5 + (i % 4) * 1.6) * u + Math.sin(t * 1.1 + h.ph) * 0.4 * u; h.g.rotation.z = Math.sin(t * 0.7 + h.ph) * 0.5 * u; h.g.rotation.x = Math.cos(t * 0.6 + h.ph) * 0.4 * u; }
    if (mode === 'moon' && (i === 1 || i === 2) && u > 0) { h.g.scale.y = 0.1; h.g.scale.x = h.g.scale.z = 1.25; }
    if (mode === 'moon' && i === 4 && u > 0) h.g.rotation.z = -0.3;
  });
  W.trees.forEach((tr, i) => {
    tr.g.position.set(tr.x, 0, tr.z); tr.g.rotation.set(0, 0, 0);
    if (mode === 'lava') { tr.g.position.y = -1.2 * u; tr.g.rotation.z = Math.sin(tr.ph) * 0.3 * u; }
    if (mode === 'float') { tr.g.position.y = (1.5 + (i % 3) * 1.8) * u; tr.g.rotation.z = Math.sin(t * 0.8 + tr.ph) * 0.7 * u; tr.g.rotation.x = Math.cos(t * 0.5 + tr.ph) * 0.5 * u; }
    if (mode === 'moon' && u > 0 && i < 4) tr.g.rotation.z = i % 2 ? 0.5 : -0.6;
  });
}
function moonDown(W, t) {            // the moon after it has landed, the cracked sky behind it
  W.moon.visible = true; W.moon.position.set(MS[0], 6.4, MS[2]); W.moon.rotation.set(0, -0.25, 0.08); W.moon.scale.set(1, 1, 1);
  W.moonFaceMat.map = W.moonFaces.worried;
}
function crackSky(W, camP, k = 1, op = 1) {
  W.crack.visible = k > 0.01; W.crack.position.set(8, 62, -120); W.crack.lookAt(camP[0], camP[1], camP[2]);
  W.crack.scale.setScalar(Math.max(0.01, k)); W.crack.material.opacity = op;
}
function duckAt(W, t, eyes = 'normal') {
  const d = W.duck; d.root.visible = true; d.root.position.set(DUCK[0], 0, DUCK[2]); d.root.rotation.y = -0.75; d.setEyes(eyes);
  d.bag.position.set(0.52, 0.3, 0.05);
  return d;
}

// ---- reset: nothing carries over from another frame ----
function reset(W) {
  W.hero.reset(); W.hero.root.rotation.order = 'YXZ'; W.hero.head.scale.setScalar(1); W.hero.setFace('neutral');
  W.newbie.reset(); W.newbie.root.visible = false;
  W.duck.reset();
  W.sign.visible = true; const sb = W.sign.userData.base; W.sign.position.set(sb[0], sb[1], sb[2]); W.sign.rotation.set(0, sb[3], sb[4]);
  W.quitSign.visible = false; W.lava.visible = false; W.moon.visible = false; W.crack.visible = false; W.gcl.visible = false; W.ring.visible = false;
  W.glow.intensity = 0; W.capMat.emissiveIntensity = 0; W.cap.rotation.set(0, 0, 0); W.cap.scale.set(1, 1, 1);
  W.capFace.visible = false; W.capHair.visible = false; W.ped.visible = true;
  W.setBurst([0, 0, 0], -1);
  W.ch.set(NCH - 1, 0, -60, 0, 0, 0, 0, 0.001);
  W.shake = 0; W.dof = 1; W.focus = null; W.capLock = false;
}

// ---- shots ----
const SHOT = {
  sign(W, t) {
    env(W, 'sunny'); town(W, t); chickens(W, t, 'none'); clones(W, t); noParts(W);
    const h = heroStand(W, t);
    const toCam = ease(t, 0.72, 0.9) * (1 - ease(t, 1.38, 1.6));
    const read = 1 - ease(t, 0.72, 0.9);
    h.head.rotation.y = lerp(0, 0.75, read) + lerp(0, -0.95, toCam); h.head.rotation.x = -0.28 * read + 0.3 * ease(t, 1.38, 1.6);
    h.setFace(t > 0.74 && t < 1.5 ? 'smile' : 'neutral');
    const u = 1 - Math.pow(1 - sat(t, 0, 0.6), 3), d = ease(t, 0.5, 1.72);
    cam(W, mixv(mixv([-4.2, 1.0, 8.8], [0.5, 1.95, 5.7], u), [0.55, 1.9, 5.1], d), mixv([0, 1.7, 0], [0.1, 1.8, -0.3], u), 50);
  },
  p1(W, t) {
    env(W, 'sunny'); town(W, t); chickens(W, t, 'none'); clones(W, t); noParts(W);
    const h = heroStand(W, t); slam(h, t, P1, 0.3);
    h.head.rotation.x = 0.3 * (1 - ease(t, P1 + 0.2, P1 + 0.4)) - 0.55 * ease(t, P1 + 0.26, P1 + 0.46);
    h.setFace(t > P1 + 0.24 ? 'surprised' : t > P1 ? 'happy' : 'smile');
    const u = ease(t, C.p1, P1), up = ease(t, P1 + 0.24, C.chick);
    cam(W, mixv([1.9, 1.8, 4.3], [1.6, 1.7, 3.7], u), [-0.45, 1.4 + up * 0.7, -0.1], 50);
  },
  chick(W, t) {
    env(W, 'sunny'); town(W, t); clones(W, t); noParts(W);
    chickens(W, t, 'rain', {T0: C.chick - 0.4});
    const h = heroStand(W, t);
    const Th = C.chick + 0.7, land = ease(t, Th - 0.02, Th + 0.05);
    h.head.rotation.x = lerp(-0.55, 0.05, land); h.setFace(t > Th ? 'worried' : 'surprised');
    const cover = ease(t, C.chick + 0.15, C.chick + 0.4);
    h.armL.rotation.x = -2.7 * cover; h.armR.rotation.x = -2.7 * cover; h.armL.rotation.z = 0.4 * cover; h.armR.rotation.z = -0.4 * cover;
    h.body.position.y = -0.1 * imp(t, Th, 10);
    const f = sat(t, Th - 0.45, Th);
    if (t > Th - 0.45) headChicken(W, H0[0], HEAD_Y + 12 * (1 - f * f) - 0.1 * imp(t, Th, 10), H0[2], 0.4 + (1 - f) * 9, 1, 1 - 0.3 * imp(t, Th, 12));
    const u = ease(t, C.chick, C.p2);
    cam(W, mixv([3.0, 0.8, 7.8], [1.5, 1.1, 6.9], u), mixv([-0.2, 3.2, -0.5], [-0.3, 2.3, -0.4], u), 58);
    W.shake = 0.03;
  },
  p2(W, t) {
    env(W, 'sunny'); town(W, t); clones(W, t); noParts(W);
    chickens(W, t, 'rain', {T0: C.chick - 0.4});
    const h = heroStand(W, t);
    const look = 1 - ease(t, wt('p2', 'i') - 0.05, wt('p2', 'i') + 0.15);
    h.head.rotation.y = -0.95 * look; h.head.rotation.x = 0.3 * (1 - look);
    slam(h, t, P2, 0.26);
    const g = ease(t, P2 + 0.1, C.giant + 0.1), grow = 1 + 2.4 * g + 0.12 * Math.sin(t * 40) * g;
    h.root.scale.setScalar(grow);
    h.setFace(g > 0.02 ? 'surprised' : look > 0.5 ? 'smile' : 'happy');
    if (g < 0.02) headChicken(W, H0[0], HEAD_Y + Math.abs(Math.sin(t * 6)) * 0.03, H0[2], 0.4 + Math.sin(t * 3) * 0.3);
    else headChicken(W, H0[0] - g * 3, HEAD_Y + g * 14, H0[2], g * 20);
    const u = ease(t, wt('p2', 'i') - 0.12, wt('p2', 'i') + 0.12);
    cam(W, mixv(mixv([0.95, 2.25, 3.2], [1.6, 1.75, 3.9], u), [2.2, 1.2, 6.2], g), mixv(mixv([-0.75, 2.15, -0.2], [-0.45, 1.5, -0.1], u), [-0.6, 3.6, -0.2], g), 50);
    W.shake = 0.07 * g;
  },
  giant(W, t) {
    env(W, 'sunny', [-4, 0, 0]); town(W, t); clones(W, t); noParts(W); W.gcl.visible = true;
    chickens(W, t, 'panic');
    const h = W.hero, Ts = S.giant.start + 0.62;
    place(h, -6, 0, -4, 0.42); h.root.scale.setScalar(12); h.idle(t, 2);
    h.armL.rotation.z = -0.3; h.armR.rotation.z = 0.3; h.head.rotation.x = 0.4; h.setFace('happy');
    const step = sat(t, Ts - 0.4, Ts); h.legR.rotation.x = -0.7 * Math.sin(step * Math.PI) * (step < 1 ? 1 : 0); h.body.position.y = 0.03 * Math.sin(step * Math.PI);
    const u = ease(t, C.giant, C.p3);
    cam(W, mixv([8.5, 0.7, 40], [6.5, 0.9, 36], u), mixv([-5.5, 12.0, -4], [-5.5, 13.4, -4], u), 60);
    W.shake = 0.5 * imp(t, Ts, 7) + 0.25 * imp(t, C.giant, 6); W.dof = 0.45; W.focus = 38;
  },
  p3(W, t) {
    env(W, 'sunny'); town(W, t); clones(W, t); chickens(W, t, 'panic');
    parts(W, t, 'stomp', {dt: t - P3, at: [0, 0, 0.5]});
    const h = W.hero; place(h, -2.4, 0, -1.6, 0); h.root.scale.setScalar(12);
    const u = sat(t, C.p3, P3); h.legR.rotation.x = -0.95 * (1 - u * u * u); h.setFace('happy');
    cam(W, [3.2, 2.4, 13.2], [-0.6, 4.2 - 1.2 * ease(t, C.p3, P3), -1], 55);
    W.shake = 0.6 * imp(t, P3, 8); W.dof = 0.5;
  },
  lava(W, t) {
    const u = ease(t, C.lava, C.lava + 1.5);
    env(W, 'lava'); town(W, t, 'lava', u); clones(W, t); parts(W, t, 'embers');
    W.lava.visible = true; W.lavaTex.offset.set(t * 0.02, t * 0.013);
    const st = [-1.6, 0, 0.3];
    chickens(W, t, 'lava', {st});
    const h = W.hero, wob = Math.sin(t * 5 + 4) * 0.1;
    place(h, st[0] + wob, 2.64, st[2], 0.95); h.setFace('worried');
    h.armL.rotation.z = -1.25 + Math.sin(t * 9) * 0.35; h.armR.rotation.z = 1.25 + Math.sin(t * 9) * 0.35; h.body.rotation.z = Math.sin(t * 9) * 0.1; h.legL.rotation.x = Math.sin(t * 9) * 0.15;
    const k = ease(t, C.lava, C.p4);
    cam(W, mixv([3.7, 3.1, 9.2], [3.0, 2.9, 8.0], k), [-0.7, 2.55, 0], 50);
    W.shake = 0.03; W.dof = 0.8;
  },
  p4(W, t) {
    env(W, 'lava'); town(W, t, 'lava', 1); clones(W, t); parts(W, t, 'embers');
    W.lava.visible = true; W.lavaTex.offset.set(t * 0.02, t * 0.013);
    const st = [-1.6, 0, 0.3]; chickens(W, t, 'lava', {st});
    const h = W.hero, u = sat(t, C.p4 + 0.06, P4), a = [st[0], 2.64, st[2]], b = [-1.2, CAP_Y + CAP_H / 2 + 0.02, 0.0];
    const p = mixv(a, b, u); p[1] += Math.sin(u * Math.PI) * 1.3 + 0.12 * imp(t, P4, 6) * Math.abs(Math.sin((t - P4) * 18));
    h.root.position.set(p[0], p[1], p[2]); h.root.rotation.set(smooth(u) * Math.PI / 2, lerp(0.95, Math.PI / 2, u), 0);
    h.armL.rotation.x = -3.0 * u; h.armR.rotation.x = -3.0 * u; h.legL.rotation.x = 0.2 * Math.sin(t * 30) * u; h.setFace(u > 0.1 ? 'happy' : 'worried');
    cam(W, [1.9, 2.7, 7.0], [-0.7, 3.1 - 0.7 * ease(t, C.p4 + 0.1, P4), 0], 50);
    W.shake = 0.03 + 0.25 * imp(t, P4, 9);
  },
  grav(W, t) {
    const u = ease(t, C.grav, C.grav + 1.1);
    env(W, 'space'); town(W, t, 'float', u); clones(W, t); noParts(W);
    chickens(W, t, 'float', {u});
    W.sign.position.y = 1.4 * u; W.sign.rotation.z = 0.5 * u; W.sign.rotation.x = -0.3 * u;
    const h = W.hero; place(h, H0[0] - 0.3 * u, 0.2 + 2.2 * u, H0[2] + 0.8 * u, 0.6);
    h.root.rotation.z = 0.9 * u + Math.sin(t * 2) * 0.2; h.root.rotation.x = 0.4 * u; h.setFace('surprised');
    h.armL.rotation.z = -1.6 + Math.sin(t * 11) * 0.7; h.armR.rotation.z = 1.6 + Math.sin(t * 11 + 1) * 0.7; h.legL.rotation.x = Math.sin(t * 11) * 0.7; h.legR.rotation.x = -Math.sin(t * 11) * 0.7;
    cam(W, mixv([3.8, 0.9, 8.6], [3.0, 1.3, 7.4], u), mixv([-0.3, 2.3, -0.5], [-0.3, 3.3, -0.5], u), 56, 0.1 * Math.sin((t - C.grav) * 2.2));
  },
  p5(W, t) {
    env(W, 'space'); town(W, t, 'float', 1); clones(W, t); noParts(W); chickens(W, t, 'float', {u: 1});
    W.sign.position.y = 1.4; W.sign.rotation.z = 0.5; W.sign.rotation.x = -0.3;
    const h = W.hero, u = sat(t, C.p5, P5), up = ease(t, P5 + 0.03, P5 + 0.3);
    h.root.position.set(0, lerp(lerp(5.9, CAP_Y + CAP_H / 2 + HEAD_Y - 0.2, u * u), 4.3, up), 0.05); h.root.rotation.set(0, 0.35, Math.PI);
    h.armL.rotation.z = -1.4; h.armR.rotation.z = 1.4; h.legL.rotation.x = Math.sin(t * 14) * 0.5; h.legR.rotation.x = -Math.sin(t * 14) * 0.5; h.setFace('happy');
    cam(W, [2.0, 2.3, 6.0], [0, 2.75, 0], 50, 0.05);
    W.shake = 0.25 * imp(t, P5, 9);
  },
  clone(W, t) {
    const u = ease(t, C.clone, C.duckA), cp = mixv([-3.4, 2.3, 8.8], [2.6, 2.6, 8.4], u);
    env(W, 'clone'); town(W, t); noParts(W);
    clones(W, t, 'pop', cp); chickens(W, t, 'face', {look: cp});
    const h = W.hero; place(h, H0[0], 0, H0[2], 0.35); h.idle(t);
    h.head.rotation.y = Math.sin((t - C.clone) * 6) * 0.9; h.setFace(t > wt('clone', 'me') ? 'happy' : 'surprised');
    h.armL.rotation.z = -0.9 * ease(t, C.clone + 0.5, C.clone + 0.8); h.armR.rotation.z = 0.9 * ease(t, C.clone + 0.5, C.clone + 0.8);
    cam(W, cp, [0, 1.6, -1.5], 56); W.dof = 0.6;
  },
  duckA(W, t) {
    env(W, 'clone'); town(W, t); noParts(W);
    const d = W.duck, u = sat(t, C.duckA, C.duckB + 0.3), e = 1 - (1 - u) * (1 - u);
    const dp = mixv([10.5, 0, 2.3], DUCK, e);
    d.root.visible = true; d.root.position.set(dp[0], 0, dp[2]); d.root.rotation.y = -1.3; d.run(t); d.setEyes('angry'); d.bag.position.set(0.5, 0.42 + Math.sin(t * 26) * 0.1, 0.05);
    clones(W, t, 'idle', [dp[0], 0, dp[2]]); chickens(W, t, 'face', {lane: true, look: dp});
    const h = heroStand(W, t); h.setFace('happy');
    cam(W, [dp[0] - 2.5, 0.6, dp[2] + 3.5], [dp[0] - 0.35, 0.62, dp[2]], 45);
    W.shake = 0.03;
  },
  duckB(W, t) {
    env(W, 'clone'); town(W, t); noParts(W);
    const d = W.duck, u = sat(t, C.duckA, C.duckB + 0.3), e = 1 - (1 - u) * (1 - u), dp = mixv([10.5, 0, 2.3], DUCK, e);
    const stop = ease(t, C.duckB + 0.2, C.duckB + 0.4);
    d.root.visible = true; d.root.position.set(dp[0], 0, dp[2]); d.root.rotation.y = lerp(-1.3, -0.75, stop); d.setEyes('angry');
    if (stop < 1) d.run(t, 1 - stop); else { d.body.position.y = Math.abs(Math.sin((t - C.duckB) * 13)) * 0.16; d.wings[0].rotation.z = -2.3; d.wings[1].rotation.z = 2.3 + Math.sin(t * 30) * 0.3; }
    d.body.rotation.x = -0.25 * (1 - stop) * (u > 0.6 ? 1 : 0);
    clones(W, t, 'idle', dp); chickens(W, t, 'face', {lane: true, look: dp});
    const h = heroStand(W, t); h.head.rotation.x = 0.32; h.head.rotation.y = -0.25; h.setFace('surprised');
    const k = ease(t, C.duckB, C.quack);
    cam(W, mixv([3.3, 1.2, 5.6], [2.9, 1.15, 5.0], k), [0.3, 1.15, 0.2], 50);
  },
  quack(W, t) {
    env(W, 'clone'); town(W, t); noParts(W);
    const d = duckAt(W, t, 'angry'), j = Math.abs(Math.sin((t - C.quack) * 15));
    d.body.position.y = j * 0.24; d.wings[0].rotation.z = -2.2 - j * 0.6; d.wings[1].rotation.z = 2.2 + j * 0.6; d.beakLo.position.y = -0.01 - j * 0.03; d.head.rotation.x = -0.15;
    const pop = outBack(sat(t, C.quack + 0.04, C.quack + 0.2));
    d.say(['STOP', 'PRESSING IT!!'], pop); d.bubble.position.x = Math.sin(t * 60) * 0.015; d.bubble.position.y = 1.52;
    clones(W, t, 'idle', DUCK); chickens(W, t, 'face', {lane: true, look: DUCK});
    const h = heroStand(W, t); h.head.rotation.x = 0.32; h.head.rotation.y = -0.25; h.setFace('neutral');
    const k = ease(t, C.quack, C.forty);
    cam(W, mixv([0.3, 1.2, 4.9], [0.45, 1.2, 4.5], k), [1.42, 1.3, 0.9], 45);
    W.shake = 0.03 * pop;
  },
  forty(W, t) {
    env(W, 'clone'); town(W, t); noParts(W);
    const d = duckAt(W, t, 'sad'); d.head.rotation.y = Math.sin(t * 16) * 0.4; d.wings[0].rotation.z = -0.4; d.wings[1].rotation.z = 0.4;
    clones(W, t, 'idle', [0, 1, 0]); chickens(W, t, 'ground');
    const h = heroStand(W, t), turn = ease(t, wt('forty', 'i'), wt('forty', 'pressed') + 0.05);
    h.head.rotation.y = lerp(-0.25, -0.95, turn); h.head.rotation.x = 0.32 * (1 - turn); h.setFace(turn > 0.5 ? 'smile' : 'neutral');
    const up = ease(t, wt('forty', 'pressed'), M0); h.armL.rotation.x = -3.0 * up; h.armL.rotation.z = 0.5 * up; h.torso.rotation.x = -0.12 * up;
    const k = ease(t, C.forty, M0);
    cam(W, mixv([0.9, 2.3, 3.3], [0.6, 2.25, 2.7], k), [-0.8, 2.1, -0.2], 50);
  },
  mont(W, t) {
    const k = Math.min(MSTATES.length - 1, Math.floor((t - M0) / MDT)), st = MSTATES[k], ts = t - (M0 + k * MDT);
    env(W, {disco: 'disco', bighead: 'sunny', snow: 'snow', giantch: 'green', flip: 'red', duckzilla: 'duckz', water: 'water', flat: 'clone', buttons: 'pink', night: 'night', all: 'disco'}[st]);
    town(W, t);
    if (st === 'snow' || st === 'all') parts(W, t, 'snow'); else if (st === 'water') parts(W, t, 'bubbles'); else if (st === 'buttons') parts(W, t, 'buttons'); else noParts(W);
    chickens(W, t, st === 'giantch' ? 'giantch' : st === 'water' ? 'swim' : 'panic');
    clones(W, t, 'dance', [1, 1, 6]);
    const d = duckAt(W, t, 'sad'); d.wings[0].rotation.z = -2.6; d.wings[1].rotation.z = 2.6; d.head.rotation.y = Math.sin(t * 30) * 0.5; d.body.position.y = Math.abs(Math.sin(t * 20)) * 0.08;
    if (st === 'duckzilla') { d.root.position.set(4.5, 0, -9); d.root.scale.setScalar(13); d.root.rotation.y = -0.4; d.head.rotation.set(0.35, 0, 0); d.setEyes('angry'); d.bag.visible = false; }
    if (st === 'disco' || st === 'all') { W.sun.color.setHSL((t * 4) % 1, 1, 0.6); W.hemi.color.setHSL((t * 4 + 0.5) % 1, 1, 0.7); }
    if (st === 'night') { W.moon.visible = true; W.moon.position.set(3, 17 - ts * 6, -34); W.moon.rotation.set(0, -0.1, 0.1); W.moonFaceMat.map = W.moonFaces.surprised; }
    const h = heroStand(W, t), ph = (t - M0) * (NM / (M1 - M0)) * Math.PI, sw = Math.sin(ph);
    h.armL.rotation.x = -1.42 - 1.5 * (0.5 + 0.5 * sw); h.armR.rotation.x = -1.42 - 1.5 * (0.5 - 0.5 * sw); h.armL.rotation.z = 0.55; h.armR.rotation.z = -0.55;
    h.torso.rotation.x = 0.3; h.torso.rotation.z = sw * 0.08; h.body.position.y = Math.abs(sw) * 0.05; h.head.rotation.x = -0.25; h.head.rotation.y = -0.4; h.setFace('happy');
    if (st === 'bighead' || st === 'all') h.head.scale.setScalar(2.4);
    if (st === 'flat') h.root.scale.set(1, 1, 0.07);
    const A = [[[1.6, 1.9, 4.0], [-0.35, 1.6, -0.1]], [[0.3, 4.0, 3.4], [-0.3, 1.4, -0.2]], [[2.9, 0.6, 2.9], [-0.4, 1.9, -0.2]]][k % 3];
    const zoom = 1 - 0.06 * sat(ts, 0, MDT);
    cam(W, [A[0][0] * zoom, A[0][1], A[0][2] * zoom], A[1], st === 'bighead' ? 60 : 52, st === 'flip' ? Math.PI : st === 'all' ? Math.sin(t * 40) * 0.25 : (k % 2 ? 0.07 : -0.07));
    W.shake = 0.07 + (st === 'all' ? 0.1 : 0); W.dof = 0.7;
  },
  crack(W, t) {
    const cp = [-2.5, 1.0, 5.4];
    env(W, 'dark'); town(W, t); noParts(W);
    clones(W, t, 'up'); chickens(W, t, 'look');
    crackSky(W, cp, 0.2 + 0.8 * outBack(sat(t, EV.thunder, EV.thunder + 0.4)) * (t >= EV.thunder ? 1 : 0), t >= EV.thunder ? 0.75 + 0.25 * Math.sin(t * 50) : 0);
    const d = duckAt(W, t, 'normal'); d.head.rotation.x = -0.7;
    const h = heroStand(W, t), up = ease(t, C.crack, C.crack + 0.14); h.head.rotation.x = -0.65 * up; h.head.rotation.y = 0.5 * up; h.setFace('surprised');
    h.armL.rotation.x = -1.42 * (1 - up); h.armL.rotation.z = 0.5 * (1 - up);
    const u = ease(t, C.crack, C.moon);
    cam(W, cp, mixv([1.2, 6.0, -12], [1.6, 8.5, -12], u), 62);
    W.shake = 0.2 * imp(t, EV.thunder, 6); W.dof = 0.35; W.focus = 7;
  },
  moon(W, t) {
    const cp = [-4.6, 1.5, 11.5], dt = t - TL, landed = dt >= 0;
    env(W, 'dark', [2, 0, -4]); town(W, t, 'moon', landed ? 1 : 0);
    parts(W, t, 'dust', {dt, at: MS});
    const hop = landed ? Math.max(0, Math.sin(dt * 7)) * Math.exp(-dt * 3.5) * 1.6 : 0;
    clones(W, t, 'up', [0, 1, 6], hop); chickens(W, t, 'look', {hop});
    crackSky(W, cp, 1, 0.8 + 0.2 * Math.sin(t * 40));
    const u = sat(t, C.moon, TL);
    W.moon.visible = true; W.moon.position.set(MS[0], lerp(78, 6.4, u * u), MS[2]); W.moon.rotation.set(0, -0.25, landed ? 0.08 : 0.25 * (1 - u));
    W.moon.scale.set(1 + 0.1 * imp(t, TL, 7), 1 - 0.14 * imp(t, TL, 7), 1 + 0.1 * imp(t, TL, 7));
    W.moonFaceMat.map = landed ? W.moonFaces.worried : W.moonFaces.surprised;
    const d = duckAt(W, t, 'normal'); d.head.rotation.x = landed ? 0 : -0.7; d.root.position.y = hop * 0.9; d.root.rotation.y = landed ? -2.6 : -0.75;
    const h = heroStand(W, t); h.head.rotation.x = -0.5 * (1 - sat(dt, 0, 0.1)); h.head.rotation.y = 0.5; h.root.position.y = hop * 0.6; h.setFace('surprised');
    if (landed) { h.armL.rotation.z = -1.2 * Math.exp(-dt * 2); h.armR.rotation.z = 1.2 * Math.exp(-dt * 2); }
    cam(W, cp, [2.6, 8.2 - 1.4 * ease(t, C.moon, TL), -8], 58);
    W.shake = 0.9 * imp(t, TL, 5); W.dof = 0.35; W.focus = 16;
  },
  quit(W, t) {
    const cp = [3.2, 1.05, 4.7], s = t - C.quit;
    env(W, 'dark', [2, 0, -4]); town(W, t, 'moon', 1); noParts(W);
    clones(W, t, 'idle', DUCK); chickens(W, t, 'look'); crackSky(W, cp, 1, 0.8); moonDown(W, t);
    const d = duckAt(W, t, s < 0.75 ? 'angry' : 'sad');
    const th = sat(s, 0.28, 1.0);                               // the briefcase goes flying
    d.wings[1].rotation.z = s < 0.28 ? 0.2 + 2.4 * ease(s, 0.1, 0.28) : 2.6 * (1 - ease(s, 0.3, 0.6));
    if (s >= 0.28) { d.bag.position.set(0.52 + th * 5, 0.9 + th * 7 - th * th * 5, 0.05 - th * 4); d.bag.rotation.set(th * 14, 0, th * 9); d.bag.visible = th < 1; }
    W.quitSign.visible = s > 0.55; W.quitSign.position.set(2.3, 0, 1.25); W.quitSign.rotation.y = -0.15; W.quitSign.scale.setScalar(Math.max(0.001, outBack(sat(s, 0.55, 0.75))));
    const walk = Math.max(0, s - 1.0), turn = ease(s, 0.85, 1.05);
    d.root.rotation.y = lerp(-0.75, 2.2, turn); d.root.position.set(DUCK[0] + Math.sin(2.2) * walk * 1.5 * turn, 0, DUCK[2] + Math.cos(2.2) * walk * 1.5 * turn);
    if (walk > 0) { d.run(t * 0.45, 0.8); d.wings[0].rotation.z = -0.15; d.wings[1].rotation.z = 0.15; d.head.rotation.x = 0.3; }
    else if (s < 0.28) d.body.position.y = Math.abs(Math.sin(s * 20)) * 0.1;
    const h = heroStand(W, t); h.head.rotation.x = 0.32; h.head.rotation.y = -0.25; h.setFace('surprised');
    const k = ease(t, C.quit, C.quiet);
    cam(W, mixv(cp, [3.5, 1.1, 4.6], k), mixv([1.7, 1.05, 0.95], [2.1, 1.05, 0.95], k), 45);
    W.dof = 0.7;
  },
  quiet(W, t) {
    const u = ease(t, C.quiet, C.last), cp = mixv([0.7, 2.7, 9.8], [0.45, 2.0, 6.2], u);
    env(W, 'dusk'); town(W, t, 'moon', 1); noParts(W);
    clones(W, t, 'still', [0, 1, 0]); chickens(W, t, 'still'); crackSky(W, cp, 1, 0.45); moonDown(W, t);
    W.quitSign.visible = true; W.quitSign.position.set(2.3, 0, 1.25); W.quitSign.rotation.y = -0.15; W.quitSign.scale.setScalar(1);
    const pulse = 0.5 + 0.5 * Math.sin((t - C.quiet) * 7.5);
    W.glow.intensity = 14 + 16 * pulse; W.capMat.emissiveIntensity = 0.35 + 0.5 * pulse;
    const h = heroStand(W, t); h.head.rotation.x = 0.3; h.setFace('neutral');
    cam(W, cp, [0, 1.55, 0], 50); W.dof = 0.9;
  },
  last(W, t) {
    const u = ease(t, C.last, PL), cp = mixv([1.5, 1.95, 3.6], [1.05, 1.8, 2.7], u);
    env(W, 'dusk'); town(W, t, 'moon', 1); noParts(W);
    clones(W, t, 'still', [0, 1, 0]); chickens(W, t, 'still'); crackSky(W, cp, 1, 0.45); moonDown(W, t);
    const pulse = 0.5 + 0.5 * Math.sin((t - C.quiet) * (7.5 + 9 * u));
    W.glow.intensity = 16 + 22 * pulse + 60 * sat(t, PL, PL + 0.2); W.capMat.emissiveIntensity = 0.4 + 0.6 * pulse + 2 * sat(t, PL, PL + 0.2);
    const h = heroStand(W, t), raise = ease(t, C.last, C.last + 0.6), down = ease(t, C.last + 0.75, PL);
    h.armL.rotation.x = lerp(-2.5 * raise, -1.42, down); h.armL.rotation.z = 0.6 * raise; h.torso.rotation.x = 0.3 * down; h.head.rotation.x = 0.3; h.setFace('smile');
    cam(W, cp, [-0.3, 1.5, -0.1], 50);
    W.shake = 0.012 + 0.03 * u;
  },
  reborn(W, t) {
    env(W, 'sunny'); town(W, t); chickens(W, t, 'none'); clones(W, t); noParts(W);
    W.hero.root.visible = false; W.capFace.visible = true; W.capHair.visible = true; W.capLock = true;
    const awake = t > EV.wake + 0.22, s = t - EV.wake;
    const blink = !awake || (s > 0.5 && s < 0.6) || (s > 0.78 && s < 0.86);
    W.capFaceMat.map = W.capFaces[(awake ? 'surprised' : 'neutral') + (blink ? '_b' : '')];
    const lookT = wt('woke', 'small');
    W.cap.rotation.y = t > lookT ? Math.sin((t - lookT) * 7) * 0.45 * (1 - ease(t, C.button - 0.35, C.button - 0.1)) : 0;
    W.cap.position.y = CAP_Y + 0.05 * imp(t, EV.wake + 0.22, 8) * Math.sin((t - EV.wake) * 30);
    const u = ease(t, lookT - 0.1, C.button);
    cam(W, mixv([0.2, 1.42, 2.5], [0.55, 1.95, 4.9], u), mixv([0, 1.2, 0], [0.1, 1.75, -0.3], u), 40);
    W.dof = 0.7;
  },
  button(W, t) {
    env(W, 'sunny'); town(W, t); chickens(W, t, 'none'); clones(W, t); noParts(W);
    W.hero.root.visible = false; W.capFace.visible = true; W.capHair.visible = true; W.capLock = true;
    W.capFaceMat.map = W.capFaces.worried;
    W.cap.rotation.y = Math.sin(t * 38) * 0.05; W.cap.position.y = CAP_Y + Math.sin(t * 46) * 0.008;
    const u = ease(t, C.button, C.new), d = lerp(3.3, 1.75, u);       // dolly zoom on his new face
    cam(W, [0.12, 1.3, d], [0, 1.2, 0], 2 * Math.atan(1.02 / d) * 180 / Math.PI);
    W.dof = 0.9;
  },
  new(W, t) {
    env(W, 'sunny'); town(W, t); chickens(W, t, 'none'); clones(W, t); noParts(W);
    W.hero.root.visible = false; W.capFace.visible = true; W.capHair.visible = true; W.capLock = true;
    const n = W.newbie, arrive = wt('new', 'and') - 0.05, u = sat(t, C.new, arrive), turn = ease(t, arrive - 0.1, arrive + 0.15);
    n.root.visible = true; place(n, lerp(-6.6, H0[0], u), 0, H0[2], lerp(Math.PI / 2, HR, turn));
    if (u < 1) n.walk(t); else n.idle(t);
    const read = ease(t, arrive, arrive + 0.2) * (1 - ease(t, 34.0, 34.2)), grin = t > 34.0;
    n.head.rotation.y = 0.75 * read - (grin ? 0.95 * ease(t, 34.0, 34.2) * (1 - ease(t, 34.4, 34.55)) : 0); n.head.rotation.x = -0.28 * read + 0.3 * ease(t, 34.4, 34.55);
    n.setFace(grin ? 'smile' : 'neutral');
    const panic = ease(t, arrive, arrive + 0.3);
    W.capFaceMat.map = W.capFaces[u < 0.5 ? 'surprised' : 'worried'];
    W.cap.rotation.y = lerp(-0.7 * sat(u, 0.15, 0.5), Math.sin(t * 24) * 0.3, panic); W.cap.position.y = CAP_Y + Math.abs(Math.sin(t * 24)) * 0.03 * panic;
    const a = ease(t, C.new, arrive + 0.1), b = ease(t, arrive + 0.2, END);
    cam(W, mixv(mixv([2.3, 1.55, 3.0], [0.5, 1.95, 5.7], a), [-4.2, 1.0, 8.8], b), mixv(mixv([-1.2, 1.35, -0.4], [0.1, 1.8, -0.3], a), [0, 1.7, 0], b), 50);
  },
};

// one posed frame for the thumbnail: mid-slam, chickens in the air, the duck losing it, the moon on its way
SHOT.thumb = (W, t) => {
  env(W, 'sunny'); town(W, t); clones(W, t); noParts(W);
  chickens(W, t, 'rain', {T0: C.chick - 0.4});
  const h = heroStand(W, t); h.armR.rotation.x = -2.9; h.armR.rotation.z = -0.25; h.armL.rotation.z = -0.5; h.torso.rotation.x = -0.08; h.head.rotation.y = -0.95; h.head.rotation.x = -0.05; h.setFace('happy');
  headChicken(W, H0[0], HEAD_Y, H0[2], 0.5);
  const d = W.duck; d.root.visible = true; d.root.position.set(1.05, 0, 1.25); d.root.rotation.y = -0.55; d.setEyes('angry');
  d.body.position.y = 0.22; d.wings[0].rotation.z = -2.5; d.wings[1].rotation.z = 2.5; d.beakLo.position.y = -0.04; d.bag.visible = false;
  W.moon.visible = true; W.moon.position.set(-1.4, 24.7, -31); W.moon.rotation.set(0.5, 0.05, -0.22); W.moon.scale.setScalar(0.5); W.moonFaceMat.map = W.moonFaces.worried;
  W.cam = {p: [1.3, 1.5, 7.0], l: [0.05, 3.0, 0], fov: 50, roll: 0, raw: true}; W.dof = 0.22; W.focus = 6.8;   // subject kept inside the centre square
};

export function shotAt(t) {
  let id = ORDER[0][0];
  for (const [k, s] of ORDER) if (t >= s) id = k;
  return id;
}

const _l = new THREE.Vector3();
export function update(W, camera, t, pose = null) {
  t = clamp(t, 0, END - 0.001);
  reset(W);
  SHOT[pose || shotAt(t)](W, t);

  // the button itself: every press pushes the cap down, throws a ring and a few sparks
  let down = 0, last = -9;
  for (const p of PRESSES) { if (p > t) break; last = p; const dt = t - p; down = Math.max(down, dt < 0.05 ? dt / 0.05 : dt < 0.14 ? 1 : 1 - sat(dt, 0.14, 0.34)); }
  if (t >= C.reborn) last = -9;
  if (!W.capLock) W.cap.position.y = CAP_Y - 0.2 * down;
  const dt = t - last;
  if (dt >= 0 && dt < 0.45) {
    const big = last === P3 ? 2.6 : 1;
    W.ring.visible = true; W.ring.scale.setScalar((1 + dt * 15) * big); W.ring.material.opacity = 0.85 * (1 - dt / 0.45);
    W.setBurst([0, CAP_Y + 0.25, 0], dt, last === P3 ? 1.6 : 0.5);
  }
  const hit = imp(t, last, 11);

  // camera
  const c = W.cam;
  if (!c.raw) {
    const dd = Math.hypot(c.p[0] - c.l[0], c.p[1] - c.l[1], c.p[2] - c.l[2]), k = 1.14;
    c.p = [c.l[0] + (c.p[0] - c.l[0]) * k, c.l[1] + (c.p[1] - c.l[1]) * k, c.l[2] + (c.p[2] - c.l[2]) * k];
    c.l = [c.l[0], c.l[1] - 0.085 * dd * (Math.abs(c.roll) > 2 ? -1 : 1), c.l[2]];
  }
  camera.position.set(c.p[0], c.p[1], c.p[2]);
  const sh = W.shake + 0.09 * hit;
  if (sh > 0) { camera.position.x += Math.sin(t * 97) * sh; camera.position.y += Math.sin(t * 131 + 1) * sh * 0.8; }
  camera.up.set(0, 1, 0); camera.lookAt(_l.set(c.l[0], c.l[1], c.l[2]));
  if (c.roll) camera.rotateZ(c.roll);
  camera.fov = c.fov * (1 - 0.06 * hit);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  if (W.focus == null) W.focus = Math.hypot(c.p[0] - c.l[0], c.p[1] - c.l[1], c.p[2] - c.l[2]);

  W.hero.applyFace(t); if (W.newbie.root.visible) W.newbie.applyFace(t + 0.4);
  W.ch.commit(); W.parts.commit();
  for (const m of [W.capFaceMat, W.moonFaceMat]) m.needsUpdate = true;
}
