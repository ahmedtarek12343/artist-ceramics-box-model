// Shared building blocks: materials with inked edges, boxes, labels, blocky avatars.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const INK = '#351f22';
export const FONT = 'Fredoka';
export const HAND = '"Gochi Hand"';

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const sat = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (u) => u * u * (3 - 2 * u);
export const ease = (t, a, b) => smooth(sat(t, a, b));
export const outBack = (u) => {
  const c1 = 1.70158, c3 = c1 + 1;
  u = clamp(u);
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
};

// ---- material: flat toy colour with a darker line along every box edge ----
function patch(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aHalf;\nvarying vec3 vObjPos;\nvarying vec3 vHalf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;\nvHalf = aHalf;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vHalf;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 dd = vHalf - abs(vObjPos);
        float m1 = min(dd.x, min(dd.y, dd.z));
        float m3 = max(dd.x, max(dd.y, dd.z));
        float m2 = dd.x + dd.y + dd.z - m1 - m3;
        float ew = 0.035 + fwidth(m2) * 1.2;
        float e = smoothstep(ew * 0.55, ew, m2);
        diffuseColor.rgb *= mix(0.5, 1.0, e);`
      );
  };
  mat.customProgramCacheKey = () => 'edge-v2';
  return mat;
}
const matCache = new Map();
export function edgeMat(color, unique = false) {
  if (!unique && matCache.has(color)) return matCache.get(color);
  const m = patch(new THREE.MeshLambertMaterial({color}));
  if (!unique) matCache.set(color, m);
  return m;
}
const geoCache = new Map();
export function boxGeo(w, h, d) {
  const k = `${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
  if (geoCache.has(k)) return geoCache.get(k);
  const g = new THREE.BoxGeometry(w, h, d);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = w / 2; a[i * 3 + 1] = h / 2; a[i * 3 + 2] = d / 2;
  }
  g.setAttribute('aHalf', new THREE.BufferAttribute(a, 3));
  geoCache.set(k, g);
  return g;
}
export function box(parent, w, h, d, color, x = 0, y = 0, z = 0, opt = {}) {
  const mat = opt.mat || edgeMat(color, opt.unique);
  const m = new THREE.Mesh(boxGeo(w, h, d), mat);
  m.position.set(x, y, z);
  if (opt.rot) m.rotation.set(opt.rot[0], opt.rot[1], opt.rot[2]);
  m.castShadow = opt.cast !== false;
  m.receiveShadow = opt.receive !== false;
  if (parent) parent.add(m);
  return m;
}

// ---- canvas helpers ----
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData = {ctx, w, h};
  return t;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// name tag floating over a head
export function makeTag(text, color = '#ffffff') {
  const tex = canvasTex(512, 128, () => {});
  const draw = (txt, col = color) => {
    const {ctx, w, h} = tex.userData;
    ctx.clearRect(0, 0, w, h);
    ctx.font = `700 76px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 16; ctx.strokeStyle = INK;
    ctx.strokeText(txt, w / 2, h / 2 + 4);
    ctx.fillStyle = col;
    ctx.fillText(txt, w / 2, h / 2 + 4);
    tex.needsUpdate = true;
  };
  draw(text);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: true, alphaTest: 0.35, fog: false}));
  s.scale.set(1.8, 0.45, 1);
  s.userData.draw = draw;
  s.userData.cur = text + '|' + color;
  s.userData.base = [1.8, 0.45];
  s.renderOrder = 10;
  return s;
}

// chat bubble (two short lines max)
export function makeBubble(wUnits = 2.1) {
  const W = 640, H = 360;
  const tex = canvasTex(W, H, () => {});
  const draw = (lines) => {
    const {ctx} = tex.userData;
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 34, 276); ctx.lineTo(W / 2, 346); ctx.lineTo(W / 2 + 34, 276);
    ctx.closePath(); ctx.stroke();
    rr(ctx, 14, 14, W - 28, 266, 60); ctx.stroke(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(W / 2 - 34, 272); ctx.lineTo(W / 2, 342); ctx.lineTo(W / 2 + 34, 272);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = INK;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const size = lines.length > 1 ? 86 : 104;
    ctx.font = `600 ${size}px ${FONT}`;
    if (lines.length > 1) {
      ctx.fillText(lines[0], W / 2, 100);
      ctx.fillText(lines[1], W / 2, 196);
    } else {
      ctx.fillText(lines[0], W / 2, 150);
    }
    tex.needsUpdate = true;
  };
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: true, alphaTest: 0.35, depthFunc: THREE.AlwaysDepth, fog: false}));
  s.center.set(0.5, 0.03);
  s.scale.set(wUnits, wUnits * H / W, 1);
  s.userData.draw = draw;
  s.userData.base = [wUnits, wUnits * H / W];
  s.userData.last = null;
  s.renderOrder = 20;
  return s;
}

// floating red/white status label used over the deleted houses
export function makeStatus() {
  const W = 512, H = 160;
  const tex = canvasTex(W, H, () => {});
  const draw = (txt, col) => {
    const {ctx} = tex.userData;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = INK; ctx.lineWidth = 22; ctx.lineJoin = 'round';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `400 120px ${HAND}`;
    ctx.strokeText(txt, W / 2, H / 2 + 6);
    ctx.fillStyle = col; ctx.fillText(txt, W / 2, H / 2 + 6);
    tex.needsUpdate = true;
  };
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: true, alphaTest: 0.3, fog: false}));
  s.scale.set(4.2, 4.2 * H / W, 1);
  s.userData.draw = draw;
  s.userData.base = [4.2, 4.2 * H / W];
  s.userData.last = null;
  s.renderOrder = 10;
  return s;
}

// ---- faces ----
function drawFace(ctx, kind, blink = false, eyeCol = null) {
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const eye = (x, y, rx, ry) => {
    if (blink) { ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(x - rx, y + 6); ctx.lineTo(x + rx, y + 6); ctx.stroke(); return; }
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    if (eyeCol) { // coloured iris with a dark pupil
      ctx.fillStyle = eyeCol; ctx.beginPath(); ctx.ellipse(x, y + ry * 0.04, rx * 0.8, ry * 0.84, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#170c08'; ctx.beginPath(); ctx.ellipse(x, y + ry * 0.08, rx * 0.42, ry * 0.46, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x - rx * 0.3, y - ry * 0.38, rx * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK;
  };
  const blush = () => {
    ctx.fillStyle = 'rgba(255,120,120,0.45)';
    ctx.beginPath(); ctx.ellipse(52, 158, 22, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(204, 158, 22, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK;
  };
  if (kind === 'neutral') {
    eye(84, 112, 17, 25); eye(172, 112, 17, 25);
    ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(128, 150, 30, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  } else if (kind === 'surprised') {
    eye(84, 112, 21, 31); eye(172, 112, 21, 31);
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(60, 60); ctx.lineTo(104, 52); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(152, 52); ctx.lineTo(196, 60); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(128, 186, 14, 18, 0, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'worried') {
    eye(84, 116, 16, 23); eye(172, 116, 16, 23);
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(60, 84); ctx.lineTo(104, 68); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(152, 68); ctx.lineTo(196, 84); ctx.stroke();
    ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(128, 204, 26, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke();
  } else if (kind === 'happy') {
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.arc(84, 122, 20, 1.1 * Math.PI, 1.9 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(172, 122, 20, 1.1 * Math.PI, 1.9 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(86, 160); ctx.quadraticCurveTo(128, 232, 170, 160); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff8a8a';
    ctx.beginPath(); ctx.ellipse(128, 192, 18, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK;
    blush();
  } else if (kind === 'smile') {
    eye(84, 112, 17, 25); eye(172, 112, 17, 25);
    ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(128, 140, 42, 0.18 * Math.PI, 0.82 * Math.PI); ctx.stroke();
    blush();
  }
}
const FACES = ['neutral', 'surprised', 'worried', 'happy', 'smile'];
// one set of face textures per eye colour, shared by every avatar (and by anything else that wears a face)
const faceSets = new Map();
export function faceSet(eye = null) {
  if (!faceSets.has(eye)) {
    const set = {};
    for (const f of FACES) { set[f] = canvasTex(256, 256, (ctx) => drawFace(ctx, f, false, eye)); set[f + '_b'] = canvasTex(256, 256, (ctx) => drawFace(ctx, f, true, eye)); }
    faceSets.set(eye, set);
  }
  return faceSets.get(eye);
}

// ---- blocky avatar ----
export function makeAvatar(o) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const mats = [];
  const M = (c) => { const m = edgeMat(c, true); mats.push(m); return m; };
  const mSkin = M(o.skin), mShirt = M(o.shirt), mPants = M(o.pants), mHair = M(o.hair), mShoe = M(o.shoe || '#3a2f36');
  const mAcc = M(o.accent || '#ffffff');
  const inkMat = new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide});
  mats.push(inkMat);
  const hull = (mesh, s = 1.07) => {
    const h = new THREE.Mesh(mesh.geometry, inkMat);
    h.scale.setScalar(s);
    mesh.add(h);
  };
  const part = (parent, w, h, d, mat, x, y, z, outlined = true) => {
    const m = box(parent, w, h, d, null, x, y, z, {mat});
    if (outlined) hull(m);
    return m;
  };
  // legs
  const legL = new THREE.Group(); legL.position.set(-0.2, 0.8, 0); body.add(legL);
  const legR = new THREE.Group(); legR.position.set(0.2, 0.8, 0); body.add(legR);
  for (const L of [legL, legR]) {
    part(L, 0.38, 0.8, 0.38, mPants, 0, -0.4, 0);
    part(L, 0.4, 0.18, 0.46, mShoe, 0, -0.71, 0.03, false);
  }
  // torso
  const torso = new THREE.Group(); torso.position.set(0, 0.8, 0); body.add(torso);
  part(torso, 0.8, 0.8, 0.42, mShirt, 0, 0.4, 0);
  if (o.stripe) part(torso, 0.82, 0.16, 0.44, mAcc, 0, 0.5, 0, false);
  if (o.pocket) part(torso, 0.44, 0.2, 0.06, mAcc, 0, 0.2, 0.22, false);
  if (o.backpack) {
    const bp = M(o.backpack);
    part(torso, 0.56, 0.56, 0.24, bp, 0, 0.42, -0.33);
    part(torso, 0.36, 0.2, 0.06, mAcc, 0, 0.32, -0.47, false);
  }
  // arms
  const armL = new THREE.Group(); armL.position.set(-0.59, 0.76, 0); torso.add(armL);
  const armR = new THREE.Group(); armR.position.set(0.59, 0.76, 0); torso.add(armR);
  for (const A of [armL, armR]) {
    part(A, 0.34, 0.6, 0.36, mShirt, 0, -0.26, 0);
    part(A, 0.3, 0.22, 0.32, mSkin, 0, -0.66, 0);
  }
  // head
  const head = new THREE.Group(); head.position.set(0, 0.82, 0); torso.add(head);
  const hg = new RoundedBoxGeometry(0.68, 0.62, 0.62, 4, 0.13);
  const hm = new THREE.Mesh(hg, new THREE.MeshLambertMaterial({color: o.skin}));
  mats.push(hm.material);
  hm.position.y = 0.33; hm.castShadow = true; head.add(hm);
  hull(hm, 1.06);
  const faceTex = faceSet(o.eye);
  let faceKind = 'neutral';
  const blinkSeed = (o.shirt.charCodeAt(2) + (o.scale || 1) * 7) % 1 + (o.style === 'sam' ? 0.37 : 0.81);
  const faceMat = new THREE.MeshBasicMaterial({map: faceTex.neutral, transparent: true, depthWrite: false});
  mats.push(faceMat);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), faceMat);
  face.position.set(0, 0.33, 0.316); head.add(face);
  // hair / hat
  if (o.style === 'sam') {
    part(head, 0.74, 0.2, 0.68, mHair, 0, 0.68, 0);
    part(head, 0.74, 0.4, 0.14, mHair, 0, 0.46, -0.3, false);
    part(head, 0.3, 0.14, 0.1, mHair, -0.2, 0.58, 0.31, false);
    part(head, 0.12, 0.3, 0.5, mHair, -0.36, 0.48, -0.06, false);
    part(head, 0.12, 0.3, 0.5, mHair, 0.36, 0.48, -0.06, false);
    part(head, 0.22, 0.14, 0.22, mHair, 0.12, 0.84, -0.05, false);
  } else {
    const cap = M(o.cap || '#2f5fd0');
    part(head, 0.74, 0.5, 0.14, mHair, 0, 0.33, -0.3, false);
    part(head, 0.12, 0.26, 0.4, mHair, -0.36, 0.44, -0.1, false);
    part(head, 0.12, 0.26, 0.4, mHair, 0.36, 0.44, -0.1, false);
    part(head, 0.76, 0.22, 0.7, cap, 0, 0.7, 0);
    part(head, 0.56, 0.07, 0.3, cap, 0, 0.62, 0.47, false);
    part(head, 0.2, 0.1, 0.2, mAcc, 0, 0.84, 0, false);
  }
  // shadow blob is handled by the real shadow map
  const tag = makeTag(o.name || '');
  tag.position.set(0, 2.92, 0); tag.visible = false; root.add(tag);
  const bubble = makeBubble(o.bubbleW || 2.1);
  bubble.position.set(0, 2.75, 0); bubble.visible = false; root.add(bubble);

  const av = {
    root, body, torso, head, armL, armR, legL, legR, tag, bubble, mats,
    setFace(f) { faceKind = f; },
    applyFace(t) {
      const b = faceKind !== 'happy' && ((t * 0.29 + blinkSeed) % 1) < 0.034;
      const tx = faceTex[faceKind + (b ? '_b' : '')];
      if (faceMat.map !== tx) { faceMat.map = tx; faceMat.needsUpdate = true; }
    },
    hug(k) {
      armL.rotation.x = -1.35 * k; armR.rotation.x = -1.35 * k; armL.rotation.z = 0.45 * k; armR.rotation.z = -0.45 * k;
      torso.rotation.x = 0.16 * k; head.rotation.z = 0.22 * k; head.rotation.x = 0.1 * k;
    },
    setOpacity(a) {
      for (const m of mats) { m.transparent = a < 0.999 || m === faceMat; m.opacity = a; }
      root.traverse((n) => { if (n.isMesh) n.castShadow = a > 0.5; });
    },
    setTag(txt, col = '#ffffff') {
      const key = txt + '|' + col;
      if (tag.userData.cur !== key) { tag.userData.draw(txt, col); tag.userData.cur = key; }
    },
    sit(t, ph = 0) {
      legL.rotation.x = -Math.PI / 2 + Math.sin(t * 3 + ph) * 0.22; legR.rotation.x = -Math.PI / 2 - Math.sin(t * 3 + ph) * 0.22;
      armL.rotation.x = 0.25; armR.rotation.x = 0.25; armL.rotation.z = -0.12; armR.rotation.z = 0.12;
    },
    reset() {
      av.setTag(o.name || '');
      root.visible = true; root.scale.setScalar(o.scale || 1);
      root.rotation.set(0, 0, 0); body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
      torso.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
      for (const p of [armL, armR, legL, legR]) p.rotation.set(0, 0, 0);
      tag.visible = false; bubble.visible = false;
      tag.position.y = 2.92; bubble.position.y = 2.75; bubble.position.x = 0;
      tag.scale.set(tag.userData.base[0], tag.userData.base[1], 1);
      bubble.scale.set(bubble.userData.base[0], bubble.userData.base[1], 1);
    },
    say(lines, pop = 1) {
      const key = lines.join('|');
      if (bubble.userData.last !== key) { bubble.userData.draw(lines); bubble.userData.last = key; }
      bubble.visible = pop > 0.01;
      bubble.scale.set(bubble.userData.base[0] * pop, bubble.userData.base[1] * pop, 1);
    },
    // poses (all driven by time)
    idle(t, amp = 1) {
      body.position.y = Math.sin(t * 2.2) * 0.012 * amp;
      armL.rotation.z = -0.06 - Math.sin(t * 2.2) * 0.02 * amp;
      armR.rotation.z = 0.06 + Math.sin(t * 2.2) * 0.02 * amp;
      armL.rotation.x = Math.sin(t * 1.7) * 0.05 * amp;
      armR.rotation.x = -Math.sin(t * 1.7) * 0.05 * amp;
    },
    walk(t, k = 1) {
      const ph = t * 9.5;
      legL.rotation.x = Math.sin(ph) * 0.75 * k; legR.rotation.x = -Math.sin(ph) * 0.75 * k;
      armL.rotation.x = -Math.sin(ph) * 0.65 * k; armR.rotation.x = Math.sin(ph) * 0.65 * k;
      body.position.y = Math.abs(Math.cos(ph)) * 0.07 * k;
      torso.rotation.z = Math.sin(ph) * 0.03 * k;
    },
    climb(t) {
      const ph = t * 11;
      armL.rotation.x = -2.5 + Math.sin(ph) * 0.45; armR.rotation.x = -2.5 - Math.sin(ph) * 0.45;
      legL.rotation.x = -0.45 - Math.sin(ph) * 0.4; legR.rotation.x = -0.45 + Math.sin(ph) * 0.4;
    },
  };
  av.reset();
  return av;
}
