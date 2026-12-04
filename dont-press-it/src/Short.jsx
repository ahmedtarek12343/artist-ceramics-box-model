import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig, delayRender, continueRender} from 'remotion';
import * as THREE from 'three';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/montserrat/900.css';
import '@fontsource/gochi-hand/400.css';
import {buildWorld} from './world.js';
import {update, counter, flash, shotAt} from './timeline.js';
import {clamp, sat, outBack, lerp, HAND} from './kit.js';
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

// ---------- press counter: hand-lettered, no box ----------
const Counter = ({t}) => {
  const c = counter(t);
  if (!c.show) return null;
  const inn = outBack(sat(t, 0.25, 0.5));
  const pop = (1 + 0.32 * Math.exp(-c.since * 12)) * inn;
  const tilt = -3 + (c.n % 2) * 5;
  const col = c.n === 0 ? '#fffaf0' : c.n < 6 ? '#ffe03a' : c.n < 30 ? '#ff9a2a' : '#ff4a3a';
  return (
    <div style={{position: 'absolute', top: 70, left: 0, right: 0, textAlign: 'center', transform: `rotate(${tilt}deg) scale(${pop})`, transformOrigin: '50% 40%', lineHeight: 1}}>
      <div style={{fontFamily: HAND, fontSize: 70, color: '#fffaf0', WebkitTextStroke: '12px #351f22', paintOrder: 'stroke fill'}}>times pressed</div>
      <div style={{fontFamily: 'Fredoka', fontWeight: 700, fontSize: 170, marginTop: -8, color: col, WebkitTextStroke: '18px #351f22', paintOrder: 'stroke fill', textShadow: '0 10px 0 #351f22'}}>{c.n}</div>
    </div>
  );
};

// ---------- thumbnail text ----------
const ThumbText = () => {
  const big = {fontFamily: 'Montserrat', fontWeight: 900, textTransform: 'uppercase', WebkitTextStroke: '26px #1b1114', paintOrder: 'stroke fill', lineHeight: 0.98, letterSpacing: -2, whiteSpace: 'nowrap'};
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', top: 70, left: 0, right: 0, textAlign: 'center', transform: 'rotate(-3deg)'}}>
        <div style={{...big, fontSize: 122, color: '#ffffff', textShadow: '0 12px 0 #1b1114'}}>I pressed it</div>
        <div style={{...big, fontSize: 196, color: '#ffe03a', textShadow: '0 16px 0 #1b1114', marginTop: 16}}>46 times</div>
      </div>
      <div style={{position: 'absolute', top: 1610, left: 0, right: 0, fontFamily: HAND, fontSize: 140, lineHeight: 1, color: '#fffaf0', WebkitTextStroke: '18px #351f22', paintOrder: 'stroke fill', transform: 'rotate(-4deg)', textAlign: 'center'}}>big mistake.</div>
    </AbsoluteFill>
  );
};

export const Short = ({q = 1, thumbT = null}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const isThumb = thumbT !== null;
  const t = isThumb ? thumbT : frame / fps;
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
      const camera = new THREE.PerspectiveCamera(50, width / height, 0.2, 800);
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
    update(W, camera, t, isThumb ? 'thumb' : null);
    post.render(W, camera);
  }, [frame, ready]);

  const wild = !isThumb && shotAt(t) === 'mont';
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <canvas ref={canvasRef} style={{width, height, filter: isThumb ? 'saturate(1.3) contrast(1.06) brightness(1.05)' : wild ? 'saturate(1.4) contrast(1.1)' : 'saturate(1.16) contrast(1.05)'}} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(20,10,30,0.4) 100%)'}} />
      <AbsoluteFill style={{background: '#ffffff', opacity: isThumb ? 0 : clamp(flash(t))}} />
      {isThumb ? <ThumbText /> : <Counter t={t} />}
      {isThumb ? null : <Captions t={t} />}
    </AbsoluteFill>
  );
};
