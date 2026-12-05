// Everything that changes over time. Driven only by t (seconds); every frame starts from a clean reset.
// Cuts and beats come from the narration timing in sentence_times.json.
import * as THREE from 'three';
import {clamp, lerp, sat, smooth, ease, outBack, rng} from './kit.js';
import {TINY, MAXS, HS, MX, SF, NCH, NPART, PEOPLE, BOTS, pscale} from './world.js';
import times from './sentence_times.json';

const S = Object.fromEntries(times.sentences.map((s) => [s.id, s]));
const wt = (id, w) => S[id].words.find((x) => x.w.toLowerCase().startsWith(w)).t;
export const END = times.duration;

// ---- beats ----
const GROW1 = wt('hook', 'block') + 0.05;            // a player makes a friend and grows
const SQUASH = wt('step', 'on') + 0.1;               // the shoe lands on him
const PECK = wt('chick', 'bullied') + 0.12;
const BAR0 = wt('update', 'update'), BAR1 = S.update.end + 0.1;
const POOF0 = wt('bots', 'single'), POOF1 = wt('bots', 'bot') + 0.05;
const SH0 = wt('shrink', 'shrank'), SH1 = SH0 + 0.5, FALL = wt('shrink', 'fell') - 0.05;
const LAND = wt('land', 'landed') + 0.12;
const SQUASH2 = wt('over', 'him') + 0.02;
const ASK = wt('req', 'friend') - 0.25;
const GROW2 = wt('grow', 'one') + 0.02;
export const EV = {GROW1, SQUASH, PECK, BAR0, BAR1, POOF0, POOF1, SH0, SH1, FALL, LAND, SQUASH2, ASK, GROW2};

export const C = {
  hookA: 0, hookB: wt('hook', 'for') - 0.12, zero: S.zero.start - 0.12, tall: S.tall.start - 0.1, step: S.step.start - 0.2, chick: S.chick.start - 0.12,
  max: S.max.start - 0.15, most: S.most.start - 0.08, cloud: S.cloud.start - 0.12, update: S.update.start - 0.2, bots: S.bots.start - 0.12, botsB: POOF1 - 0.3,
  shrink: S.shrink.start - 0.1, fall: FALL, land: S.land.start - 0.1, over: S.over.start - 0.25, req: S.req.start - 0.2, grow: S.grow.start - 0.15,
  still: S.still.start - 0.1, view: S.view.start - 0.12,
};
const ORDER = Object.entries(C).sort((a, b) => a[1] - b[1]);
export function shotAt(t) { let id = ORDER[0][0]; for (const [k, s] of ORDER) if (t >= s) id = k; return id; }
export function flash(t) {
  let a = 0;
  for (const [T, k] of [[GROW1, 0.25], [GROW2, 0.35], [LAND, 0.3]]) if (t >= T) a = Math.max(a, k * Math.exp(-(t - T) * 10));
  return a;
}

// ---- moods ----
const MOODS = {
  sunny: {top: '#2f7fe6', bot: '#bfe9ff', fog: '#cfeaff', near: 60, far: 320, sun: '#fff3d6', sunI: 2.6, hs: '#e6f0ff', hg: '#b4d49a', hI: 1.25, ground: '#6fcf5c', cloud: '#ffffff'},
  high: {top: '#1f62d6', bot: '#d4f0ff', fog: '#e4f4ff', near: 90, far: 420, sun: '#fff3d6', sunI: 2.6, hs: '#e6f0ff', hg: '#b4d49a', hI: 1.3, ground: '#6fcf5c', cloud: '#ffffff'},
  update: {top: '#1a1240', bot: '#7a5ab8', fog: '#5a4a8a', near: 50, far: 300, sun: '#e8dcff', sunI: 2.1, hs: '#c8b8ff', hg: '#5a6a5a', hI: 1.35, ground: '#4f8f5c', cloud: '#b0a0e0'},
  sunset: {top: '#3a3a8a', bot: '#ffb070', fog: '#ffc890', near: 40, far: 260, sun: '#ffc080', sunI: 2.4, hs: '#ffd8b0', hg: '#8a6a50', hI: 1.15, ground: '#8ab85a', cloud: '#ffd0b0'},
};
function env(W, name, focus = [0, 0, 0], size = 24) {
  const m = MOODS[name];
  W.skyMat.uniforms.top.value.set(m.top); W.skyMat.uniforms.bot.value.set(m.bot);
  W.scene.fog.color.set(m.fog); W.scene.fog.near = m.near; W.scene.fog.far = m.far;
  W.sun.color.set(m.sun); W.sun.intensity = m.sunI; W.hemi.color.set(m.hs); W.hemi.groundColor.set(m.hg); W.hemi.intensity = m.hI;
  W.groundMat.color.set(m.ground); W.cloudMat.color.set(m.cloud); W.cloudMat.emissive.set(m.cloud);
  const k = Math.max(1, size / 24);
  W.sun.target.position.set(focus[0], focus[1], focus[2]); W.sun.position.set(focus[0] - 14 * k, focus[1] + 30 * k, focus[2] + 20 * k); W.sun.target.updateMatrixWorld();
  const sc = W.sun.shadow.camera;
  if (sc.right !== size) { sc.left = -size; sc.right = size; sc.top = size; sc.bottom = -size; sc.near = 1; sc.far = 80 * k; sc.updateProjectionMatrix(); }
}

// ---- helpers ----
const mixv = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const place = (a, p, ry = 0) => { a.root.position.set(p[0], p[1], p[2]); a.root.rotation.y = ry; };
const imp = (t, T, k = 9) => (t >= T ? Math.exp(-(t - T) * k) : 0);
const cam = (W, p, l, fov = 50, o = {}) => { W.cam = {p, l, fov, roll: o.roll || 0, near: o.near || 0.2, raw: o.raw}; };
const MXH = 1.95 * MAXS;                     // height of Max's eyes before the update
const MAXSPOT = add(HS, [0.36, 0, -0.06]);  // where Max lands
const PR = (() => { const r = rng(909); return Array.from({length: NPART}, () => [r(), r(), r(), r()]); })();
const toward = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]);

function squash(a, s, t, T, dur = 0.38) {      // flattened by a shoe, then pops back
  if (t < T) return;
  const u = t - T;
  if (u < dur) { a.root.scale.set(s * 1.5, s * 0.16, s * 1.5); }
  else { const b = outBack(sat(u, dur, dur + 0.22)); a.root.scale.set(s * lerp(1.5, 1, b), s * lerp(0.16, 1, b), s * lerp(1.5, 1, b)); }
}
function people(W, t, mode = 'idle', o = {}) {
  W.people.forEach((a, i) => {
    const [x, z, ry, f] = PEOPLE[i];
    a.reset(); place(a, [x, 0, z], ry); a.idle(t + i);
    a.setFace(i % 2 ? 'smile' : 'happy');
    if (o.tags) { a.tag.visible = true; }
    if (mode === 'up') { a.head.rotation.x = -0.5; a.setFace('surprised'); }
    if (mode === 'chat') { a.head.rotation.y = Math.sin(t * 1.3 + i) * 0.4; }
    a.applyFace(t + i * 0.37);
  });
}
function walker(W, t, i, T, to, from) {     // townsperson i walks through, putting a foot down where 'to' is at time T
  const a = W.people[i], v = 2.1, dir = [to[0] - from[0], to[2] - from[2]], L = Math.hypot(dir[0], dir[1]);
  const d = (t - T) * v;
  place(a, [to[0] + dir[0] / L * d, 0, to[2] + dir[1] / L * d], Math.atan2(dir[0], dir[1]));
  a.walk(t * 0.9, 1); a.tag.visible = false;
  return a;
}
function stomper(W, t, i, T, spot, from, hold = 0.45) {   // walks up, lifts a foot over 'spot' and stomps straight down on it at T
  const a = W.people[i], v = 2.1, sc = a.root.scale.x;
  const dx = spot[0] - from[0], dz = spot[2] - from[2], L = Math.hypot(dx, dz), d = [dx / L, dz / L], ry = Math.atan2(dx, dz);
  const R = [Math.cos(ry), -Math.sin(ry)];                     // the walker's right, in the ground plane
  const stop = [spot[0] - R[0] * 0.2 * sc, 0, spot[2] - R[1] * 0.2 * sc];   // right foot lands exactly on spot
  const T0 = T - 0.6, T1 = T + hold;
  let off = 0;
  if (t < T0) off = -(T0 - t) * v; else if (t > T1) off = (t - T1) * v;
  place(a, [stop[0] + d[0] * off, 0, stop[2] + d[1] * off], ry); a.tag.visible = false;
  if (t < T0 || t > T1) { a.walk(t * 0.9, t < T0 ? 1 - sat(t, T0 - 0.15, T0) : sat(t, T1, T1 + 0.15)); return a; }
  const up = ease(t, T0, T - 0.12), down = sat(t, T - 0.12, T);
  a.legR.rotation.x = -1.25 * up * (1 - down * down);           // knee up, foot hovering over him... then STOMP
  a.legL.rotation.x = 0.08 * up * (1 - down);
  a.torso.rotation.x = -0.12 * up * (1 - down); a.armR.rotation.x = 0.5 * up * (1 - down); a.armL.rotation.x = -0.4 * up * (1 - down);
  a.body.position.y = 0.04 * up * (1 - down);
  return a;
}
function bots(W, t, mode) {
  W.bots.forEach((a, i) => {
    a.reset(); const [x, z] = BOTS[i];
    const tp = POOF0 + (i / (BOTS.length - 1)) * (POOF1 - POOF0 - 0.1);
    if (mode === 'none' || (mode === 'poof' && t >= tp)) { a.root.visible = false; return; }
    place(a, [x, 0, z], toward([x, 0, z], MX)); a.setFace('neutral'); a.tag.visible = true;
    a.head.rotation.x = -0.45; a.armR.rotation.z = 2.4 + Math.sin(t * 9 + i) * 0.3;     // cheering for Max, in perfect sync
    if (mode === 'poof' && t > tp - 0.12) { const k = sat(t, tp - 0.12, tp); a.root.scale.set(1 + 0.3 * k, 1 - 0.5 * k, 1 + 0.3 * k); }
    a.applyFace(0);
  });
}
function parts(W, t, mode) {
  W.partsMat.color.set(mode === 'poof' ? '#bfe8ff' : '#fff6c8');
  for (let i = 0; i < NPART; i++) {
    const r = PR[i];
    if (mode === 'poof') {
      const b = i % BOTS.length, tp = POOF0 + (b / (BOTS.length - 1)) * (POOF1 - POOF0 - 0.1), dt = t - tp;
      if (dt < 0 || dt > 0.6) { W.parts.set(i, 0, -80, 0, 0.001); continue; }
      const [x, z] = BOTS[b], a = r[0] * 6.283, sp = 2 + r[1] * 3;
      W.parts.set(i, x + Math.cos(a) * sp * dt, 1.2 + r[2] * 1.6 + (2 + r[3] * 3) * dt, z + Math.sin(a) * sp * dt, 0.35 * (1 - dt / 0.6), dt * 8 + i);
    } else if (mode === 'motes') {
      const u = (t * (0.05 + r[0] * 0.05) + r[1]) % 1;
      W.parts.set(i, SF[0] + (r[2] - 0.5) * 3, 0.2 + u * 1.6, SF[2] + (r[3] - 0.5) * 3 - 0.5, 0.008 + r[0] * 0.006, t + i);
    } else W.parts.set(i, 0, -80, 0, 0.001);
  }
}
function chickens(W, t, mode) {
  for (let i = 0; i < NCH; i++) {
    if (mode === 'bully' && i === 0) {
      // runs him down and pecks him right on the head
      const {p, d, ry} = chaseRun(t), gap = lerp(0.8, 0.34, ease(t, C.chick + 0.1, PECK - 0.12));
      const stopT = Math.min(t, PECK + 0.05), q = chaseRun(stopT).p;
      const c = [q[0] - d[0] * gap, 0, q[2] - d[1] * gap];
      const strike = t < PECK - 0.12 ? 0.2 * Math.max(0, Math.sin(t * 9)) : t < PECK ? lerp(0.2, 1.5, sat(t, PECK - 0.12, PECK)) : lerp(1.5, 0.1, sat(t, PECK + 0.12, PECK + 0.35));
      W.ch.set(i, c[0], t < PECK ? Math.abs(Math.sin(t * 11)) * 0.03 : 0, c[2], ry, strike, 0.75);
    } else if (mode === 'roam' && i < 6) {
      const a = i * 1.7 + t * 0.4; W.ch.set(i, -8 + i * 2.6 + Math.sin(a) * 0.4, Math.abs(Math.sin(t * 7 + i)) * 0.08, 4.5 + (i % 3) + Math.cos(a) * 0.4, a + 1.6, 0.1 * Math.max(0, Math.sin(t * 5 + i)), 0.9);
    } else W.ch.hide(i);
  }
}
function chaseRun(t) {                       // the hero's running line in the chicken shot
  const d = [0.944, 0.33], run = sat(t, C.chick + 0.15, C.max) * 0.5;
  return {p: [HS[0] - 0.1 + d[0] * run, 0, HS[2] - 0.05 + d[1] * run], d, ry: Math.atan2(d[0], d[1])};
}
function heroAt(W, t, p = HS, ry = 0.5, s = TINY) {
  const h = W.hero; h.root.rotation.order = 'XYZ'; h.root.visible = true; place(h, p, ry); h.root.scale.setScalar(s); h.idle(t, 1.5); h.tag.visible = true;
  return h;
}
function maxTag(W, n, col = '#ffffff') { W.max.setTag(n === 1 ? '1 friend' : `${n.toLocaleString('en-US')} friends`, col); }
function bigMax(W, t) {
  const m = W.max; m.root.visible = true; place(m, MX, 0.25); m.root.scale.setScalar(MAXS); m.idle(t, 0.6); m.tag.visible = true; m.setFace('happy');
  m.tag.position.y = 2.82;
  return m;
}
function tagCount(t) { return Math.round(9999 * Math.pow(1 - sat(t, POOF0, POOF1), 1.6)); }

// ---- reset ----
function reset(W) {
  for (const a of [W.hero, W.max]) { a.reset(); a.root.visible = false; }
  W.hero.setTag('0 friends'); maxTag(W, 9999);
  for (const a of W.people) { a.reset(); a.root.visible = false; }
  for (const a of W.bots) { a.reset(); a.root.visible = false; }
  W.banner.visible = false; W.sunflower.visible = true;
  for (let k = 0; k < 3; k++) W.setBurst(k, [0, 0, 0], -1);
  W.shake = 0; W.dof = 1; W.focus = null;
}

// ---- shots ----
const SHOT = {
  hookA(W, t) {
    env(W, 'sunny'); people(W, t, 'chat', {tags: true}); bots(W, t, 'idle'); chickens(W, t, 'roam'); parts(W, t);
    bigMax(W, t);
    // two players high-five and both grow a block
    const A = W.people[3], B = W.people[0], f0 = PEOPLE[3][3], f1 = PEOPLE[0][3];
    const pa = [-0.55, 0, 0.9], pb = [0.55, 0, 0.9];
    place(A, pa, 1.4); place(B, pb, -1.4);
    const five = ease(t, GROW1 - 0.35, GROW1 - 0.05) * (1 - ease(t, GROW1 + 0.3, GROW1 + 0.6));
    A.armR.rotation.z = 2.6 * five; A.armR.rotation.x = -0.3 * five; B.armL.rotation.z = -2.6 * five; B.armL.rotation.x = -0.3 * five;
    const g = outBack(sat(t, GROW1, GROW1 + 0.3));
    A.root.scale.setScalar(lerp(pscale(f0), pscale(f0 + 1), g) + 0.08 * imp(t, GROW1, 12)); B.root.scale.setScalar(lerp(pscale(f1), pscale(f1 + 1), g) + 0.08 * imp(t, GROW1, 12));
    if (t > GROW1) { A.setTag(`${f0 + 1} friends`, '#ffe03a'); B.setTag(`${f1 + 1} friends`, '#ffe03a'); A.setFace('happy'); B.setFace('happy'); }
    A.applyFace(t); B.applyFace(t + 0.3);
    W.setBurst(0, [0, 2.4, 0.9], t - GROW1, 0.7);
    const u = ease(t, 0, C.hookB);
    cam(W, mixv([0.6, 1.9, 6.2], [0.35, 2.05, 5.0], u), [0, 1.85, 0.9], 50);
  },
  hookB(W, t) {
    env(W, 'sunny', [-2, 0, -12], 48); people(W, t, 'chat', {tags: true}); bots(W, t, 'idle'); chickens(W, t, 'roam'); parts(W, t);
    bigMax(W, t);
    const A = W.people[3], B = W.people[0]; place(A, [-0.55, 0, 0.9], 1.4); place(B, [0.55, 0, 0.9], -1.4);
    A.root.scale.setScalar(pscale(PEOPLE[3][3] + 1)); B.root.scale.setScalar(pscale(PEOPLE[0][3] + 1));
    A.setTag(`${PEOPLE[3][3] + 1} friends`, '#ffe03a'); B.setTag(`${PEOPLE[0][3] + 1} friends`, '#ffe03a');
    const u = ease(t, C.hookB, C.zero);
    cam(W, mixv([3.0, 2.2, 9.5], [6.5, 4.5, 21], u), mixv([0, 2.2, 0], [-2.5, 9.5, -14], u), 55);
    W.dof = 0.4;
  },
  zero(W, t) {
    env(W, 'sunny', HS, 3); people(W, t); chickens(W, t, 'roam'); parts(W, t);
    const h = heroAt(W, t, HS, 0.45); h.setFace(t > wt('zero', 'zero') ? 'smile' : 'neutral');
    const wave = ease(t, wt('zero', 'zero') - 0.1, wt('zero', 'zero') + 0.1); h.armR.rotation.z = 2.6 * wave + Math.sin(t * 14) * 0.25 * wave;
    // the camera hunts through the grass and finds him
    const u = 1 - Math.pow(1 - sat(t, C.zero, C.zero + 0.75), 3), k = ease(t, C.zero + 0.75, C.tall);
    cam(W, mixv(mixv(add(HS, [-0.9, 1.3, 2.2]), add(HS, [0.12, 0.2, 0.95]), u), add(HS, [0.1, 0.19, 0.78]), k), mixv(add(HS, [0.2, 0.05, 0]), add(HS, [0, 0.19, 0]), u), 46, {near: 0.01});
  },
  tall(W, t) {
    env(W, 'sunny', HS, 4); people(W, t); chickens(W, t, 'roam'); parts(W, t);
    const h = heroAt(W, t, HS, 0.45); h.setFace('smile'); h.armR.rotation.z = 0.5; h.head.rotation.x = -0.3 * ease(t, 5.4, 5.7);
    // a townsperson standing right next to him, for scale
    const p = W.people[1]; place(p, add(HS, [-0.55, 0, -0.35]), 0.9); p.root.scale.setScalar(pscale(12)); p.tag.visible = false;
    const T = wt('tall', 'this'), u = ease(t, T - 0.05, T + 0.45);
    cam(W, mixv(add(HS, [0.1, 0.19, 0.78]), add(HS, [0.9, 2.9, 3.6]), u), mixv(add(HS, [0, 0.19, 0]), add(HS, [-0.2, 0.9, -0.3]), u), 46, {near: 0.01});
    W.dof = lerp(1, 0.5, u);
  },
  step(W, t) {
    env(W, 'sunny', HS, 3); people(W, t); chickens(W, t, 'roam'); parts(W, t);
    const h = heroAt(W, t, HS, 0.7); h.setFace(t > SQUASH ? 'worried' : 'surprised'); h.head.rotation.x = -0.45; squash(h, TINY, t, SQUASH, 0.62);
    h.armL.rotation.z = -1.0; h.armR.rotation.z = 1.0;
    stomper(W, t, 6, SQUASH, HS, add(HS, [-4, 0, 1.4]), 0.18);
    W.people[2].root.visible = true; walker(W, t, 2, SQUASH - 0.9, add(HS, [0.3, 0, -0.9]), add(HS, [3, 0, -0.2]));
    W.shake = 0.004 * imp(t, SQUASH, 10);
    const u = ease(t, C.step, C.chick);
    cam(W, mixv(add(HS, [0.5, 0.75, -2.7]), add(HS, [0.3, 0.55, -2.1]), u), add(HS, [0.1, 0.45, 0.05]), 52, {near: 0.01});
  },
  chick(W, t) {
    env(W, 'sunny', HS, 3); people(W, t); parts(W, t);
    chickens(W, t, 'bully');
    const h = W.hero, R = chaseRun(Math.min(t, PECK)), k = sat(t, PECK, PECK + 0.4);
    const p = [R.p[0] + R.d[0] * 0.24 * Math.sin(k * Math.PI / 2), 0.13 * Math.sin(k * Math.PI), R.p[2] + R.d[1] * 0.24 * Math.sin(k * Math.PI / 2)];
    heroAt(W, t, p, R.ry); h.root.rotation.order = 'YXZ';
    if (t < PECK) { h.walk(t * 1.8, 1.2); h.setFace('worried'); h.head.rotation.y = -0.9; }
    else {                                        // knocked flying, lands flat on his face, legs kicking
      h.root.rotation.x = smooth(k) * Math.PI / 2 * (1 - 0.06 * Math.sin(sat(t, PECK + 0.4, PECK + 0.6) * Math.PI));
      h.root.position.y += 0.015 * smooth(k);
      h.armL.rotation.x = h.armR.rotation.x = -2.6 * smooth(k);
      if (k >= 1) { h.legL.rotation.x = 0.4 * Math.sin(t * 22); h.legR.rotation.x = -0.4 * Math.sin(t * 22); }
      h.setFace('surprised');
    }
    const u = ease(t, C.chick, C.max);
    W.sunflower.visible = false;
    const Rc = chaseRun(Math.min(t, PECK + 0.2)), fo = lerp(-0.15, 0.2, ease(t, PECK, PECK + 0.5)), mid = [Rc.p[0] + Rc.d[0] * fo, 0, Rc.p[2] + Rc.d[1] * fo], pr = [-Rc.d[1], Rc.d[0]];
    const z = lerp(2.5, 2.0, u);
    cam(W, [mid[0] + pr[0] * z, 0.7, mid[2] + pr[1] * z], [mid[0], 0.32, mid[2]], 50, {near: 0.01, raw: true});
    W.shake = 0.003 * imp(t, PECK, 9);
  },
  max(W, t) {
    env(W, 'sunny', [MX[0], 0, MX[2] + 10], 40); people(W, t); bots(W, t, 'idle'); chickens(W, t, 'roam'); parts(W, t);
    const m = bigMax(W, t); m.tag.visible = false;
    const u = ease(t, C.max, C.most);
    cam(W, mixv([-2.6, 1.6, 5.5], [-2.2, 2.4, 6.5], u), mixv([MX[0] + 1, 8, MX[2]], [MX[0] + 1, 46, MX[2]], u), 62, {raw: true});
    W.dof = 0.35;
  },
  most(W, t) {
    env(W, 'high', [MX[0], 30, MX[2]], 60); bots(W, t, 'idle'); parts(W, t);
    const m = bigMax(W, t); m.armR.rotation.z = 0.4 + 0.2 * Math.sin(t * 2); m.head.rotation.x = 0.15;
    const u = ease(t, C.most, C.cloud);
    cam(W, mixv([MX[0] + 80, 50, MX[2] + 150], [MX[0] + 70, 52, MX[2] + 132], u), mixv([MX[0], 50, MX[2]], [MX[0], 54, MX[2]], u), 50, {raw: true});
    W.dof = 0.25;
  },
  cloud(W, t) {
    env(W, 'high', [MX[0], 60, MX[2]], 40);
    const m = bigMax(W, t); m.tag.visible = false; m.setFace('happy');
    m.armR.rotation.z = 2.2 + Math.sin(t * 7) * 0.4; m.head.rotation.z = 0.08 * Math.sin(t * 2);
    const u = ease(t, C.cloud, C.update);
    cam(W, mixv([MX[0] + 34, 60, MX[2] + 62], [MX[0] + 28, 61, MX[2] + 52], u), [MX[0] - 0.5, 58, MX[2]], 50, {raw: true});
    W.dof = 0.6;
  },
  update(W, t) {
    const dark = ease(t, C.update, C.update + 0.5);
    env(W, dark > 0.5 ? 'update' : 'sunny', [0, 0, -6], 30); people(W, t, dark > 0.5 ? 'up' : 'idle', {tags: true}); bots(W, t, 'idle'); chickens(W, t, 'roam'); parts(W, t);
    bigMax(W, t).tag.visible = false;
    const cp = [1.5, 1.2, 9];
    W.banner.visible = t > C.update + 0.35; W.drawBanner(sat(t, BAR0, BAR1));
    W.banner.position.set(4, 15 + 2 * outBack(sat(t, C.update + 0.35, C.update + 0.7)), -14); W.banner.lookAt(cp[0], cp[1], cp[2]);
    W.banner.scale.setScalar(0.24 * Math.max(0.01, outBack(sat(t, C.update + 0.35, C.update + 0.7))));
    const u = ease(t, C.update, C.bots);
    cam(W, mixv(cp, [1.0, 0.9, 8.2], u), mixv([3, 13, -14], [3.6, 15, -14], u), 60, {raw: true});
    W.dof = 0.3; W.focus = 40;
  },
  bots(W, t) {
    env(W, 'update', [MX[0], 0, MX[2] + 12], 30); bots(W, t, 'poof'); parts(W, t, 'poof');
    const m = bigMax(W, t); maxTag(W, tagCount(t), '#ff8a8a'); m.tag.visible = false;
    
    const u = ease(t, C.bots, C.botsB);
    cam(W, mixv([MX[0] + 1, 4.2, MX[2] + 7.5], [MX[0] + 0.5, 3.6, MX[2] + 8.5], u), [MX[0], 3.4, MX[2] + 18], 62);
    W.dof = 0.5;
  },
  botsB(W, t) {
    env(W, 'update', [MX[0], 60, MX[2]], 40);
    const m = bigMax(W, t); m.tag.visible = true; m.tag.position.y = 2.95; maxTag(W, tagCount(t), tagCount(t) === 0 ? '#ff5a5a' : '#ff9a9a');
    m.setFace(t > POOF1 - 0.1 ? 'worried' : 'surprised'); m.head.rotation.x = 0.2;
    cam(W, [MX[0] + 10, 60, MX[2] + 66], [MX[0] - 0.3, 63, MX[2]], 50, {raw: true});
    W.shake = 0.06 * imp(t, POOF1, 6);
  },
  shrink(W, t) {
    env(W, 'update', [MX[0], 60, MX[2]], 40);
    const m = W.max; m.root.visible = true; m.tag.visible = true; maxTag(W, 0, '#ff5a5a');
    const k = Math.pow(sat(t, SH0, SH1), 0.6), s = Math.exp(lerp(Math.log(MAXS), Math.log(TINY), k));
    place(m, [MX[0], MXH - 1.95 * s, MX[2]], 0.25); m.root.scale.setScalar(s); m.setFace(k > 0.9 ? 'worried' : 'surprised');
    m.body.rotation.z = 0.15 * Math.sin(t * 40) * (1 - k);
    // after shrinking he hangs in the air for a moment, looks down...
    m.head.rotation.x = 0.6 * ease(t, SH1 + 0.15, SH1 + 0.35);
    const u = ease(t, C.shrink, SH1);
    cam(W, mixv([MX[0] + 10, 60, MX[2] + 66], [MX[0] + 0.6, MXH + 0.1, MX[2] + 1.6], u), mixv([MX[0] - 0.3, 63, MX[2]], [MX[0], MXH - 0.03, MX[2]], u), 50, {near: 0.02, raw: true});
    W.dof = 1;
  },
  fall(W, t) {
    env(W, 'update', [HS[0], 0, HS[2]], 30);
    const m = W.max; m.root.visible = true; m.root.scale.setScalar(TINY); m.tag.visible = true; maxTag(W, 0, '#ff5a5a');
    // he falls from the clouds onto the hero's patch of grass
    const u = sat(t, FALL, LAND), e = u * u;
    const pos = [lerp(MX[0], MAXSPOT[0], smooth(u)), lerp(MXH - 1.95 * TINY, MAXSPOT[1], e), lerp(MX[2], MAXSPOT[2], smooth(u))];
    m.root.position.set(pos[0], pos[1], pos[2]); m.root.rotation.set(0.4, t * 5, 0.3 * Math.sin(t * 9));
    m.armL.rotation.z = -2.6 + Math.sin(t * 20) * 0.4; m.armR.rotation.z = 2.6 + Math.sin(t * 20 + 1) * 0.4; m.legL.rotation.x = Math.sin(t * 20) * 0.6; m.legR.rotation.x = -Math.sin(t * 20) * 0.6;
    m.setFace('surprised');
    cam(W, add(pos, [0.25, 0.55, 0.9]), add(pos, [0, -0.1, 0]), 52, {near: 0.02});
    W.dof = 1.2; W.focus = 1.0;
    // the world rushes past: clouds while he's high up
    W.shake = 0.01;
  },
  land(W, t) {
    env(W, 'sunny', HS, 3); people(W, t); chickens(W, t, 'roam'); parts(W, t);
    const h = heroAt(W, t, HS, 0.9);
    const jump = Math.max(0, Math.sin(sat(t, LAND + 0.02, LAND + 0.3) * Math.PI)); h.root.position.y += 0.04 * jump;
    h.setFace(t > LAND ? 'surprised' : 'neutral'); h.head.rotation.y = t > LAND ? 0.5 : 0; h.head.rotation.x = t < LAND ? -0.6 * ease(t, LAND - 0.5, LAND - 0.3) : 0;
    const m = W.max; m.root.visible = t > LAND - 0.35; m.root.scale.setScalar(TINY); m.tag.visible = true; maxTag(W, 0, '#ff5a5a');
    const fy = t < LAND ? lerp(1.4, 0, sat(t, LAND - 0.35, LAND)) : 0;
    place(m, add(MAXSPOT, [0, fy, 0]), -0.9); squash(m, TINY, t, LAND, 0.08);
    // dizzy
    m.head.rotation.z = 0.25 * Math.sin((t - LAND) * 9) * imp(t, LAND + 0.2, 1.2); m.setFace('worried'); m.body.rotation.z = 0.12 * Math.sin((t - LAND) * 9) * imp(t, LAND, 1.5);
    W.setBurst(1, add(MAXSPOT, [0, 0.02, 0]), t - LAND, 0.08, '#e8e0c8');
    W.shake = 0.006 * imp(t, LAND, 9);
    const u = ease(t, C.land, C.over);
    cam(W, mixv(add(HS, [0.3, 0.16, 0.9]), add(HS, [0.24, 0.15, 0.78]), u), add(HS, [0.17, 0.14, -0.02]), 48, {near: 0.01});
  },
  over(W, t) {
    env(W, 'sunny', HS, 3); people(W, t); chickens(W, t, 'roam'); parts(W, t);
    const h = heroAt(W, t, HS, 0.9); h.setFace(t > SQUASH2 ? 'surprised' : 'neutral'); h.head.rotation.y = 0.5;
    const m = W.max; m.root.visible = true; place(m, MAXSPOT, -0.9); m.root.scale.setScalar(TINY); m.idle(t); m.tag.visible = true; maxTag(W, 0, '#ff5a5a');
    m.setFace(t > SQUASH2 ? 'worried' : 'neutral'); m.head.rotation.x = -0.4; squash(m, TINY, t, SQUASH2, 0.7);
    stomper(W, t, 4, SQUASH2, MAXSPOT, add(MAXSPOT, [4, 0, 1.6]), 0.4);
    W.shake = 0.004 * imp(t, SQUASH2, 10);
    cam(W, add(HS, [-0.35, 0.09, 0.9]), add(HS, [0.2, 0.28, -0.05]), 58, {near: 0.01});
  },
  req(W, t) {
    env(W, 'sunny', HS, 3); people(W, t); chickens(W, t, 'roam'); parts(W, t);
    const h = heroAt(W, t, HS, 0.95); h.setFace('smile'); h.head.rotation.y = 0.35;
    const hand = ease(t, ASK - 0.2, ASK + 0.1); h.armR.rotation.x = -1.4 * hand; h.armR.rotation.z = -0.2 * hand;
    h.bubble.position.set(-0.25, 2.8, 0); h.say(['wanna be', 'friends?'], outBack(sat(t, ASK, ASK + 0.2)));
    const m = W.max; m.root.visible = true; place(m, MAXSPOT, -1.0); m.root.scale.setScalar(TINY); m.idle(t); m.tag.visible = true; maxTag(W, 0, '#ff5a5a');
    const yes = t > S.req.end - 0.05;
    m.setFace(yes ? 'happy' : 'surprised'); m.head.rotation.x = yes ? 0.25 * Math.max(0, Math.sin((t - S.req.end) * 12)) * imp(t, S.req.end, 2) : 0;
    const u = ease(t, C.req, C.grow);
    cam(W, mixv(add(HS, [0.1, 0.17, 0.95]), add(HS, [0.15, 0.17, 0.8]), u), add(HS, [0.17, 0.2, -0.03]), 48, {near: 0.01});
  },
  grow(W, t) {
    env(W, 'sunny', HS, 3); people(W, t); chickens(W, t, 'roam'); parts(W, t);
    const g = outBack(sat(t, GROW2, GROW2 + 0.32)), s = lerp(TINY, 2 * TINY, g) + 0.03 * imp(t, GROW2, 10);
    const h = heroAt(W, t, HS, 0.7, s); const m = W.max; m.root.visible = true; place(m, add(MAXSPOT, [0.06, 0, 0]), -0.7); m.root.scale.setScalar(s); m.idle(t); m.tag.visible = true;
    if (t > GROW2) { h.setTag('1 friend', '#ffe03a'); maxTag(W, 1, '#ffe03a'); h.setFace('happy'); m.setFace('happy'); h.armR.rotation.z = 2.5; m.armL.rotation.z = -2.5; }
    else { maxTag(W, 0, '#ff5a5a'); h.setFace('smile'); m.setFace('smile'); }
    W.setBurst(0, add(HS, [0.2, 0.25, 0]), t - GROW2, 0.14);
    const u = ease(t, C.grow, C.still);
    cam(W, mixv(add(HS, [0.15, 0.2, 1.0]), add(HS, [0.2, 0.3, 1.35]), u), add(HS, [0.2, 0.27, 0]), 48, {near: 0.01});
  },
  still(W, t) {
    env(W, 'sunny', HS, 4); people(W, t); chickens(W, t, 'roam'); parts(W, t);
    const s = 2 * TINY, h = heroAt(W, t, HS, 0.7, s); h.setTag('1 friend', '#ffe03a'); h.setFace('happy'); h.head.rotation.x = -0.5;
    const m = W.max; m.root.visible = true; place(m, add(MAXSPOT, [0.06, 0, 0]), -0.7); m.root.scale.setScalar(s); m.idle(t + 1); m.tag.visible = true; maxTag(W, 1, '#ffe03a'); m.setFace('happy'); m.head.rotation.x = -0.5;
    h.armR.rotation.z = 2.4 + Math.sin(t * 12) * 0.3; m.armL.rotation.z = -2.4 - Math.sin(t * 12 + 1) * 0.3;
    // a normal player walks right past, towering over them
    const w = walker(W, t, 7, S.still.start + 0.6, add(HS, [-0.25, 0, -0.75]), add(HS, [-4, 0, -2.0])); w.root.scale.setScalar(pscale(11));
    const u = ease(t, C.still, C.view - 0.2);
    cam(W, mixv(add(HS, [0.2, 0.3, 1.35]), add(HS, [0.9, 2.3, 4.4]), u), mixv(add(HS, [0.2, 0.27, 0]), add(HS, [-0.1, 1.0, -0.4]), u), 48, {near: 0.01});
    W.dof = lerp(1, 0.6, u);
  },
  view(W, t) {
    env(W, 'sunset', SF, 4); people(W, t); chickens(W, t, 'roam'); parts(W, t, 'motes');
    // sitting on top of the sunflower, legs dangling, watching the sun go down
    const s = 2 * TINY, top = [SF[0], 0.98, SF[2]];
    const h = W.hero; h.root.visible = true; place(h, add(top, [-0.07, -0.8 * s + 0.02, 0.04]), 0.1); h.root.scale.setScalar(s); h.sit(t); h.setFace('smile'); h.tag.visible = false;
    const m = W.max; m.root.visible = true; place(m, add(top, [0.07, -0.8 * s + 0.02, 0.04]), -0.1); m.root.scale.setScalar(s); m.sit(t, 1.3); m.setFace('happy'); m.tag.visible = false;
    h.head.rotation.y = 0.25 * ease(t, 33.5, 33.8); m.head.rotation.y = -0.25 * ease(t, 33.6, 33.9);
    const u = ease(t, C.view, END);
    cam(W, mixv(add(top, [0.08, 0.1, 0.62]), add(top, [0.9, 1.2, 3.4]), u), mixv(add(top, [0.0, 0.16, 0]), add(top, [-0.2, 0.25, -1.5]), u), 50, {near: 0.01});
    W.dof = lerp(1.1, 0.7, u);
  },
};

const _l = new THREE.Vector3();
export function update(W, camera, t, pose = null) {
  t = clamp(t, 0, END - 0.001);
  reset(W);
  SHOT[pose || shotAt(t)](W, t);
  const c = W.cam;
  if (!c.raw) {   // keep the subject above the captions: look a touch lower, so it sits higher in the frame
    const dd = Math.hypot(c.p[0] - c.l[0], c.p[1] - c.l[1], c.p[2] - c.l[2]);
    c.l = [c.l[0], c.l[1] - 0.09 * dd, c.l[2]];
  }
  camera.position.set(c.p[0], c.p[1], c.p[2]);
  if (W.shake > 0) { camera.position.x += Math.sin(t * 97) * W.shake; camera.position.y += Math.sin(t * 131 + 1) * W.shake * 0.8; }
  camera.up.set(0, 1, 0); camera.lookAt(_l.set(c.l[0], c.l[1], c.l[2]));
  if (c.roll) camera.rotateZ(c.roll);
  camera.fov = c.fov; camera.near = c.near; camera.far = 900;
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  if (W.focus == null) W.focus = Math.hypot(c.p[0] - c.l[0], c.p[1] - c.l[1], c.p[2] - c.l[2]);
  for (const a of [W.hero, W.max]) if (a.root.visible) a.applyFace(t);
  W.ch.commit(); W.parts.commit();
}

// one posed frame for the thumbnail: the tiny hero (0 friends) at the feet of a towering popular player
SHOT.thumb = (W, t) => {
  env(W, 'sunny', HS, 6); people(W, 1); W.people.forEach((a) => { a.root.visible = false; }); chickens(W, 1, 'roam'); parts(W, 1);
  const h = heroAt(W, 1, HS, 0.15); h.setFace('worried'); h.head.rotation.x = -0.5; h.armR.rotation.z = 2.5; h.setTag('0 friends', '#ff5a5a');
  const m = W.max; m.root.visible = true; place(m, add(HS, [0.7, 0, -5.6]), 0.3); m.root.scale.setScalar(4.2); W.sunflower.visible = false; m.idle(1); m.setFace('happy');
  m.head.rotation.x = 0.35; m.tag.visible = false;
  W.max.applyFace(0); h.applyFace(0);
  W.cam = {p: add(HS, [-0.05, 0.2, 0.55]), l: add(HS, [0.3, 2.6, -4]), fov: 80, roll: -0.05, near: 0.01, raw: true};
  W.focus = 0.55; W.dof = 0.6;
};
