import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig, delayRender, continueRender} from 'remotion';
import * as THREE from 'three';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/montserrat/900.css';
import '@fontsource/gochi-hand/400.css';
import {buildWorld} from './world.js';
import {update, CUTS, DIPS, EV} from './timeline.js';
import {clamp, sat, smooth, ease, outBack, lerp, HAND, makeAvatar} from './kit.js';
import {GY} from './world.js';
import times from './sentence_times.json';

// ---------- word timing for captions: real word starts measured from the narration ----------
function buildChunks() {
  const chunks = [];
  for (const s of times.sentences) {
    const timed = s.words.map((w, i) => ({w: w.w, start: w.t, end: i + 1 < s.words.length ? s.words[i + 1].t : s.end}));
    let cur = [];
    const flush = () => { if (cur.length) { chunks.push({words: cur, start: cur[0].start, end: cur[cur.length - 1].end}); cur = []; } };
    for (const wd of timed) {
      const len = cur.reduce((a, b) => a + b.w.length + 1, 0);
      if (cur.length >= 3 || len + wd.w.length > 15) flush();
      cur.push(wd);
      if (/[,.?:]$/.test(wd.w)) flush();
    }
    flush();
  }
  // each chunk stays up until the next one starts (max 0.5 s of hang)
  chunks.forEach((c, i) => { const nx = chunks[i + 1]; c.hold = Math.min(nx ? nx.start : c.end + 0.6, c.end + 0.5); });
  return chunks;
}
const CHUNKS = buildChunks();

const Captions = ({t}) => {
  const c = CHUNKS.find((k) => t >= k.start - 0.03 && t < k.hold);
  if (!c) return null;
  const pop = lerp(0.82, 1, outBack(sat(t, c.start - 0.03, c.start + 0.09)));
  return (
    <AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'center'}}>
      <div style={{position: 'absolute', top: 1270, width: 1000, textAlign: 'center', transform: `scale(${pop})`, fontFamily: 'Montserrat', fontWeight: 900, fontSize: 100, lineHeight: 1.08, letterSpacing: -1, textTransform: 'uppercase'}}>
        {c.words.map((w, i) => {
          const active = t >= w.start && t < (c.words[i + 1] ? c.words[i + 1].start : c.hold);
          return (
            <span key={i} style={{display: 'inline-block', margin: '0 20px', color: active ? '#ffe03a' : '#ffffff', WebkitTextStroke: '16px #1b1114', paintOrder: 'stroke fill', textShadow: '0 10px 0 #1b1114', transform: active ? 'scale(1.1) rotate(-2deg)' : 'none'}}>
              {w.w}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- time-lapse: the years, hand-lettered, no box ----------
const YearCounter = ({t}) => {
  if (t < CUTS.s7b + 0.15 || t >= CUTS.s8a) return null;
  const lin = sat(t, EV.tlStart, EV.tlEnd);
  const year = Math.min(8, Math.max(1, Math.ceil(lin * 8)));
  const done = lin >= 1;
  const sinceTick = (lin * 8) % 1;
  const pop = done ? 1 + 0.2 * Math.sin(sat(t, EV.tlEnd, EV.tlEnd + 0.3) * Math.PI) : 1 + 0.14 * (1 - sat(sinceTick, 0, 0.25));
  const tilt = done ? -3 : -4 + (year % 2) * 3;
  return (
    <div style={{position: 'absolute', top: 190, left: 0, right: 0, textAlign: 'center', fontFamily: HAND, fontSize: 190, lineHeight: 1, color: done ? '#ffd65a' : '#fffaf0', WebkitTextStroke: '18px #351f22', paintOrder: 'stroke fill', transform: `rotate(${tilt}deg) scale(${pop})`, textShadow: '0 10px 0 #351f22'}}>
      {done ? '8 years' : `year ${year}`}
    </div>
  );
};

// ---------- depth of field: blur by distance from the focus plane ----------
const DOF_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DOF_FRAG = `
#include <packing>
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform float near; uniform float far; uniform float focus; uniform float maxR; uniform vec2 px;
varying vec2 vUv;
float dist(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, near, far); }
float coc(float d){ return clamp(abs(d - focus) / max(d, 0.001) * 1.25 - 0.1, 0.0, 1.0); }
void main(){
  float d0 = dist(vUv); float c0 = coc(d0);
  vec4 sum = texture2D(tColor, vUv); float wsum = 1.0;
  if (c0 * maxR > 0.6) {
    for (int i = 1; i <= 22; i++) {
      float fi = float(i);
      float r = sqrt(fi / 22.0);
      float a = fi * 2.39996323;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r * c0 * maxR * px;
      float d = dist(uv);
      // a sharp thing in front must not smear into the blur behind it
      float w = d < d0 - 0.3 ? step(r * c0, coc(d) + 0.02) : 1.0;
      sum += texture2D(tColor, uv) * w; wsum += w;
    }
  }
  gl_FragColor = vec4(sum.rgb / wsum, 1.0);
  #include <colorspace_fragment>
}`;
function makePost(renderer, w, h) {
  const depthTexture = new THREE.DepthTexture(w, h);
  depthTexture.type = THREE.UnsignedIntType;
  const rt = new THREE.WebGLRenderTarget(w, h, {samples: 4, type: THREE.HalfFloatType, depthTexture, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
  const mat = new THREE.ShaderMaterial({
    vertexShader: DOF_VERT, fragmentShader: DOF_FRAG, depthTest: false, depthWrite: false,
    uniforms: {tColor: {value: rt.texture}, tDepth: {value: depthTexture}, near: {value: 0.2}, far: {value: 800}, focus: {value: 8}, maxR: {value: 10}, px: {value: new THREE.Vector2(1 / w, 1 / h)}},
  });
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    render(W, camera) {
      renderer.setRenderTarget(rt); renderer.render(W.scene, camera);
      renderer.setRenderTarget(null);
      mat.uniforms.near.value = camera.near; mat.uniforms.far.value = camera.far;
      mat.uniforms.focus.value = W.focus; mat.uniforms.maxR.value = h * 0.0072 * W.dof;
      renderer.render(scene, cam);
    },
  };
}

export const DURATION = times.duration;

// ---------- thumbnail: one still frame of the film with the hook as a title ----------
const ThumbText = () => {
  const big = {fontFamily: 'Montserrat', fontWeight: 900, textTransform: 'uppercase', WebkitTextStroke: '26px #1b1114', paintOrder: 'stroke fill', lineHeight: 0.98, letterSpacing: -2};
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', top: 120, left: 0, right: 0, textAlign: 'center', transform: 'rotate(-3deg)'}}>
        <div style={{...big, fontSize: 128, color: '#ffffff', textShadow: '0 12px 0 #1b1114'}}>online for</div>
        <div style={{...big, fontSize: 200, color: '#ffe03a', textShadow: '0 16px 0 #1b1114', whiteSpace: 'nowrap', marginTop: 14}}>8 years</div>
      </div>
      <div style={{position: 'absolute', top: 1500, left: 0, right: 0, fontFamily: HAND, fontSize: 132, lineHeight: 1, color: '#fffaf0', WebkitTextStroke: '16px #351f22', paintOrder: 'stroke fill', transform: 'rotate(-4deg)', textAlign: 'center'}}>who is that??</div>
      <svg width="1080" height="1920" style={{position: 'absolute', left: 0, top: 0}}>
        <path d="M 950 1440 C 975 1370, 920 1280, 810 1230" fill="none" stroke="#351f22" strokeWidth="34" strokeLinecap="round" />
        <path d="M 810 1230 l 86 -2 M 810 1230 l 30 80" fill="none" stroke="#351f22" strokeWidth="34" strokeLinecap="round" />
        <path d="M 950 1440 C 975 1370, 920 1280, 810 1230" fill="none" stroke="#fffaf0" strokeWidth="14" strokeLinecap="round" />
        <path d="M 810 1230 l 86 -2 M 810 1230 l 30 80" fill="none" stroke="#fffaf0" strokeWidth="14" strokeLinecap="round" />
      </svg>
    </AbsoluteFill>
  );
};

// ---------- channel art: the channel's own character, as a profile picture and a banner ----------
const MASCOT = {skin: '#f2c9a0', shirt: '#ff9a1f', pants: '#2b3350', hair: '#1c1a20', accent: '#ffffff', stripe: true, style: 'sam', eye: '#5a3216'};
function poseBrand(R, brand) {
  const {W, camera} = R;
  update(W, camera, 10.0);                                  // the sunny treehouse world
  W.sam.root.visible = false; W.leo.root.visible = false; W.sign.visible = false;
  if (!R.mascot) { R.mascot = makeAvatar(MASCOT); W.scene.add(R.mascot.root); }
  const m = R.mascot; m.reset();
  if (brand === 'pfp') {
    // head and shoulders, high up so only sky is behind him
    W.skyMat.uniforms.top.value.set('#2f6fe8'); W.skyMat.uniforms.bot.value.set('#8fdcff');
    m.root.position.set(0, 200, 0); m.root.rotation.y = 0.32;
    m.head.rotation.y = -0.14; m.head.rotation.z = -0.07;
    m.setFace('smile'); m.applyFace(0.2);
    camera.fov = 30; camera.position.set(0.1, 202.05, 3.25); camera.lookAt(0, 201.9, 0);
    W.sun.position.set(-7, 212, 13); W.sun.target.position.set(0, 201.5, 0); W.sun.target.updateMatrixWorld(); W.sun.intensity = 2.9; W.hemi.intensity = 1.5;
    W.dof = 0; W.focus = 3.2;
  } else {
    W.groundMat.color.set('#74c95e');
    m.root.position.set(4.6, GY, 14); m.root.rotation.y = 0.22;
    m.armL.rotation.z = -2.6; m.armR.rotation.z = 1.35; m.head.rotation.z = -0.06;
    m.setFace('happy'); m.applyFace(0.2);
    camera.fov = 35; camera.position.set(7.5, 1.75, 29.2); camera.lookAt(7.5, 1.42, 14);
    W.dof = 1.3; W.focus = 15.2;
  }
  camera.rotation.z = 0; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
const BannerText = () => (
  <AbsoluteFill>
    <div style={{position: 'absolute', left: 1068, top: 572, width: 980, textAlign: 'center', transform: 'rotate(-2deg)'}}>
      <div style={{fontFamily: 'Montserrat', fontWeight: 900, fontSize: 156, letterSpacing: -3, lineHeight: 1, color: '#ffe03a', WebkitTextStroke: '30px #1b1114', paintOrder: 'stroke fill', textShadow: '0 16px 0 #1b1114'}}>SUBSCRIBE</div>
      <div style={{fontFamily: HAND, fontSize: 84, lineHeight: 1, marginTop: 32, color: '#fffaf0', WebkitTextStroke: '14px #351f22', paintOrder: 'stroke fill'}}>for more blocky stories!</div>
    </div>
  </AbsoluteFill>
);

export const Short = ({q = 1, thumbT = null, brand = null}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const isThumb = thumbT !== null;
  const t = brand ? 10 : isThumb ? thumbT : frame / fps;
  const canvasRef = useRef(null);
  const [handle] = useState(() => delayRender('fonts + world'));
  const [ready, setReady] = useState(false);
  const R = useRef(null);

  useEffect(() => {
    let dead = false;
    (async () => {
      await Promise.all([
        document.fonts.load('600 40px Fredoka'), document.fonts.load('700 40px Fredoka'), document.fonts.load('900 40px Montserrat'), document.fonts.load('400 40px "Gochi Hand"'),
      ]);
      await document.fonts.ready;
      if (dead) return;
      const renderer = new THREE.WebGLRenderer({canvas: canvasRef.current, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
      renderer.setPixelRatio(1);
      renderer.setSize(Math.round(width * q), Math.round(height * q), false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      const W = buildWorld();
      const camera = new THREE.PerspectiveCamera(55, width / height, 0.2, 800);
      const post = makePost(renderer, Math.round(width * q), Math.round(height * q));
      R.current = {renderer, W, camera, post};
      setReady(true);
      continueRender(handle);
    })();
    return () => { dead = true; };
  }, []);

  useLayoutEffect(() => {
    if (!R.current) return;
    const {W, camera, post} = R.current;
    if (brand) poseBrand(R.current, brand); else update(W, camera, t);
    post.render(W, camera);
  }, [frame, ready]);

  // cream dip on location / time changes
  let dip = 0;
  for (const d of DIPS) dip = Math.max(dip, 1 - Math.abs(t - d) / 0.16);
  if (t >= CUTS.s1b) dip = Math.max(dip, 0.85 * (1 - sat(t, CUTS.s1b, CUTS.s1b + 0.14)));
  const flashback = t >= CUTS.s8b && t < CUTS.s9a;
  const final = sat(t, EV.lastBlock, EV.lastBlock + 0.25) * (1 - sat(t, EV.lastBlock + 0.25, EV.lastBlock + 0.9));

  return (
    <AbsoluteFill style={{background: '#000'}}>
      <canvas ref={canvasRef} style={{width, height, filter: brand ? 'saturate(1.2) contrast(1.04) brightness(1.04)' : isThumb ? 'saturate(1.3) contrast(1.05) brightness(1.22)' : flashback ? 'sepia(0.32) saturate(1.25) brightness(1.04)' : 'saturate(1.12) contrast(1.04)'}} />
      {/* vignette */}
      {brand ? null : <AbsoluteFill style={{background: flashback ? 'radial-gradient(ellipse at 50% 45%, rgba(255,240,200,0) 45%, rgba(255,236,190,0.5) 100%)' : 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(20,10,30,0.42) 100%)'}} />}
      {brand ? null : <AbsoluteFill style={{background: '#fff3c4', opacity: final * 0.18}} />}
      {brand ? null : <YearCounter t={t} />}
      {brand === 'banner' ? <BannerText /> : null}
      {brand ? null : isThumb ? <ThumbText /> : <AbsoluteFill style={{background: '#fff4e0', opacity: clamp(dip)}} />}
      {brand || isThumb ? null : <Captions t={t} />}
    </AbsoluteFill>
  );
};
