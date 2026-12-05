import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig, delayRender, continueRender} from 'remotion';
import * as THREE from 'three';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/montserrat/900.css';
import '@fontsource/gochi-hand/400.css';
import {buildWorld} from './world.js';
import {update, flash, shotAt, fxAt, setRenderer} from './timeline.js';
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

// ---------- the "camera": depth of field, ambient occlusion, bloom, filmic tone mapping ----------
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// bright parts only, for the glow
const BRIGHT_FRAG = `
uniform sampler2D tColor; varying vec2 vUv;
void main(){ vec3 c = texture2D(tColor, vUv).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor = vec4(c * smoothstep(1.0, 2.2, l), 1.0); }`;
const BLUR_FRAG = `
uniform sampler2D tColor; uniform vec2 dir; varying vec2 vUv;
void main(){ vec3 s = texture2D(tColor, vUv).rgb * 0.2270270270;
  s += (texture2D(tColor, vUv + dir * 1.3846153846).rgb + texture2D(tColor, vUv - dir * 1.3846153846).rgb) * 0.3162162162;
  s += (texture2D(tColor, vUv + dir * 3.2307692308).rgb + texture2D(tColor, vUv - dir * 3.2307692308).rgb) * 0.0702702703;
  gl_FragColor = vec4(s, 1.0); }`;
const FINAL_FRAG = `
#include <packing>
uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D tBloom;
uniform float near; uniform float far; uniform float focus; uniform float maxR; uniform vec2 px; uniform float projScale; uniform float aoK; uniform float bloomK;
varying vec2 vUv;
float dist(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, near, far); }
float coc(float d){ return clamp(abs(d - focus) / max(d, 0.001) * 1.25 - 0.1, 0.0, 1.0); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  float d0 = dist(vUv); float c0 = coc(d0);
  vec3 sum = texture2D(tColor, vUv).rgb; float wsum = 1.0;
  if (c0 * maxR > 0.6) {
    for (int i = 1; i <= 22; i++) {
      float fi = float(i); float r = sqrt(fi / 22.0); float a = fi * 2.39996323;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r * c0 * maxR * px;
      float d = dist(uv);
      float w = d < d0 - 0.3 ? step(r * c0, coc(d) + 0.02) : 1.0;
      sum += texture2D(tColor, uv).rgb * w; wsum += w;
    }
  }
  vec3 col = sum / wsum;
  // contact shadows in corners and creases: nearby surfaces that sit in front of this one
  float ao = 0.0;
  if (d0 < 120.0) {
    float rad = clamp(0.55 * projScale / d0, 3.0, 90.0); float rot = hash(gl_FragCoord.xy) * 6.2831;
    for (int i = 0; i < 12; i++) {
      float fi = float(i); float r = (fi + 1.0) / 12.0; float a = fi * 2.39996323 + rot;
      float d = dist(vUv + vec2(cos(a), sin(a)) * r * rad * px);
      float dz = d0 - d;
      ao += smoothstep(0.03, 0.18, dz) * (1.0 - smoothstep(0.6, 1.4, dz));
    }
    ao = ao / 12.0;
  }
  col *= 1.0 - aoK * ao * (1.0 - c0);
  col += texture2D(tBloom, vUv).rgb * bloomK;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function makePost(renderer, w, h) {
  const depthTexture = new THREE.DepthTexture(w, h);
  depthTexture.type = THREE.UnsignedIntType;
  const rt = new THREE.WebGLRenderTarget(w, h, {samples: 4, type: THREE.HalfFloatType, depthTexture, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
  const bw = Math.round(w / 4), bh = Math.round(h / 4);
  const opt = {type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false};
  const bA = new THREE.WebGLRenderTarget(bw, bh, opt), bB = new THREE.WebGLRenderTarget(bw, bh, opt);
  const sm = (frag, uniforms, tone = false) => new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: tone});
  const bright = sm(BRIGHT_FRAG, {tColor: {value: rt.texture}});
  const blur = sm(BLUR_FRAG, {tColor: {value: null}, dir: {value: new THREE.Vector2()}});
  const fin = sm(FINAL_FRAG, {tColor: {value: rt.texture}, tDepth: {value: depthTexture}, tBloom: {value: bA.texture}, near: {value: 0.2}, far: {value: 800}, focus: {value: 8}, maxR: {value: 10},
    px: {value: new THREE.Vector2(1 / w, 1 / h)}, projScale: {value: 1}, aoK: {value: 0.55}, bloomK: {value: 0.35}}, true);
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fin); quad.frustumCulled = false; scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  return {
    render(W, camera) {
      renderer.setRenderTarget(rt); renderer.render(W.scene, camera);
      pass(bright, bA);
      for (let i = 0; i < 2; i++) {
        blur.uniforms.tColor.value = bA.texture; blur.uniforms.dir.value.set((1 + i * 2) / bw, 0); pass(blur, bB);
        blur.uniforms.tColor.value = bB.texture; blur.uniforms.dir.value.set(0, (1 + i * 2) / bh); pass(blur, bA);
      }
      const u = fin.uniforms;
      u.near.value = camera.near; u.far.value = camera.far; u.focus.value = W.focus; u.maxR.value = h * 0.0072 * W.dof;
      u.projScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      pass(fin, null);
    },
  };
}

export const DURATION = times.duration;

// ---------- thumbnail text: kept in the centre square, which grid views keep ----------
const ThumbText = () => {
  const big = {fontFamily: 'Montserrat', fontWeight: 900, textTransform: 'uppercase', WebkitTextStroke: '24px #1b1114', paintOrder: 'stroke fill', lineHeight: 0.98, letterSpacing: -2, whiteSpace: 'nowrap'};
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', top: 1000, left: 0, right: 0, textAlign: 'center', transform: 'rotate(-3deg)'}}>
        <div style={{...big, fontSize: 112, color: '#ffffff', textShadow: '0 12px 0 #1b1114'}}>i skipped</div>
        <div style={{...big, fontSize: 112, color: '#ffe03a', textShadow: '0 14px 0 #1b1114', marginTop: 10}}>my whole life</div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- fast-forward / rewind overlay: a hand-drawn VCR mark, scanlines and a tint ----------
const Tape = ({t}) => {
  const {ff, rew} = fxAt(t);
  if (!ff && !rew) return null;
  const col = rew ? '#7fc0ff' : '#ffe03a', wob = Math.sin(t * 40) * 6;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: rew ? 'rgba(40,90,200,0.16)' : 'rgba(255,200,40,0.08)', mixBlendMode: 'multiply'}} />
      <AbsoluteFill style={{backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.13) 0px, rgba(0,0,0,0.13) 3px, transparent 3px, transparent 9px)', transform: `translateY(${(t * 600) % 9}px)`}} />
      <div style={{position: 'absolute', top: 210 + wob * 0.3, left: 0, right: 0, textAlign: 'center', fontFamily: HAND, fontSize: 190, lineHeight: 1, color: col, WebkitTextStroke: '14px #1b1114', paintOrder: 'stroke fill', transform: `rotate(${rew ? 4 : -4}deg)`, letterSpacing: -18}}>
        {rew ? '<<' : '>>'}
      </div>
      <div style={{position: 'absolute', top: 400, left: 0, right: 0, textAlign: 'center', fontFamily: HAND, fontSize: 78, color: '#ffffff', WebkitTextStroke: '10px #1b1114', paintOrder: 'stroke fill', transform: `rotate(${rew ? 3 : -3}deg)`}}>
        {rew ? 'REWIND' : `x${[100, 500, 1000, 9999][Math.floor(t * 6) % 4]}`}
      </div>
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
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82;
      const W = buildWorld(); setRenderer(renderer);
      const camera = new THREE.PerspectiveCamera(50, width / height, 0.2, 900);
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

  const wild = false;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <canvas ref={canvasRef} style={{width, height, filter: isThumb ? 'saturate(1.3) contrast(1.06) brightness(1.05)' : wild ? 'saturate(1.4) contrast(1.1)' : 'saturate(1.08) contrast(1.03)'}} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(20,10,30,0.4) 100%)'}} />
      <AbsoluteFill style={{background: '#ffffff', opacity: isThumb ? 0 : clamp(flash(t))}} />
      {isThumb ? null : <Tape t={t} />}
      {isThumb ? <ThumbText /> : <Captions t={t} />}
    </AbsoluteFill>
  );
};
