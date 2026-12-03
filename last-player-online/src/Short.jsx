import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig, delayRender, continueRender} from 'remotion';
import * as THREE from 'three';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/montserrat/900.css';
import {buildWorld} from './world.js';
import {update, CUTS, DIPS, EV} from './timeline.js';
import {clamp, sat, smooth, ease, outBack, lerp} from './kit.js';
import times from './sentence_times.json';

// ---------- word timing for captions (proportional inside each real sentence) ----------
function buildChunks() {
  const chunks = [];
  for (const s of times.sentences) {
    const words = s.text.split(' ');
    const wts = words.map((w) => {
      const core = w.replace(/[^A-Za-z0-9']/g, '');
      let x = core.length + 1.6;
      if (/[,]$/.test(w)) x += 2.6;
      if (/[.?:]$/.test(w)) x += 4.0;
      return x;
    });
    // the pause after the final word belongs to the gap, not the sentence
    wts[wts.length - 1] -= 3.4;
    const total = wts.reduce((a, b) => a + b, 0);
    let acc = 0;
    const timed = words.map((w, i) => {
      const st = s.start + (acc / total) * (s.end - s.start);
      acc += wts[i];
      return {w, start: st, end: s.start + (acc / total) * (s.end - s.start)};
    });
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

// ---------- shot 1: the game page with an empty server list ----------
const Thumb = ({w = 960, h = 540}) => (
  <div style={{width: w, height: h, borderRadius: 36, overflow: 'hidden', position: 'relative', background: 'linear-gradient(#5aa0ea, #ffe0b0)', border: '8px solid #1b1114'}}>
    <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: h * 0.2, background: '#63b84f'}} />
    <div style={{position: 'absolute', left: w * 0.44, bottom: h * 0.16, width: w * 0.12, height: h * 0.5, background: '#7a5235', border: '6px solid #1b1114'}} />
    <div style={{position: 'absolute', left: w * 0.27, bottom: h * 0.5, width: w * 0.46, height: h * 0.42, background: '#48ab4d', border: '6px solid #1b1114', borderRadius: 14}} />
    <div style={{position: 'absolute', left: w * 0.36, bottom: h * 0.36, width: w * 0.28, height: h * 0.22, background: '#b98552', border: '6px solid #1b1114', borderRadius: 8}} />
    <div style={{position: 'absolute', left: w * 0.33, bottom: h * 0.57, width: w * 0.34, height: h * 0.06, background: '#b84a40', border: '6px solid #1b1114', borderRadius: 8}} />
    <div style={{position: 'absolute', left: w * 0.47, bottom: h * 0.38, width: w * 0.06, height: h * 0.11, background: '#ffcf70', border: '5px solid #1b1114'}} />
  </div>
);
const SERVERS = [0, 0, 0, 0, 0, 0, 1, 0, 0];
const GameMenu = ({t}) => {
  // camera: hold on the title, slide down the dead server list, push in on the one live row
  const scroll = ease(t, 1.7, 3.0);
  const push = ease(t, 2.9, 4.0);
  const fly = Math.pow(sat(t, 4.05, 4.42), 2);
  const rowY = 1130 + 6 * 172 + 76; // centre of the live row in page space
  const camY = lerp(lerp(960, 1900, scroll), rowY + 40, push);
  const camX = 540 + fly * 300;
  const sc = lerp(1, 1.08, push) * (1 + fly * 9);
  const badge = 1 + 0.16 * Math.sin(sat(t, 1.25, 1.75) * Math.PI);
  const click = sat(t, 3.85, 4.05);
  const blink = 0.5 + 0.5 * Math.sin(t * 9);
  return (
    <AbsoluteFill style={{background: '#151821', overflow: 'hidden', fontFamily: 'Fredoka', color: '#fff'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 3000, transformOrigin: '0 0', transform: `translate(${540 - camX * sc}px, ${860 - camY * sc}px) scale(${sc})`}}>
        <div style={{position: 'absolute', left: 60, top: 110, fontSize: 44, fontWeight: 600, color: '#8b93a8', letterSpacing: 2}}>GAMES  ›  BUILDING</div>
        <div style={{position: 'absolute', left: 60, top: 190}}><Thumb /></div>
        <div style={{position: 'absolute', left: 60, top: 770, fontSize: 104, fontWeight: 700}}>Build Together</div>
        <div style={{position: 'absolute', left: 60, top: 910, display: 'flex', gap: 24, alignItems: 'center'}}>
          <div style={{background: '#e8483f', border: '6px solid #1b1114', borderRadius: 22, padding: '10px 28px', fontSize: 50, fontWeight: 700, transform: `scale(${badge})`, transformOrigin: '0 50%'}}>LAST UPDATE: 8 YEARS AGO</div>
        </div>
        <div style={{position: 'absolute', left: 60, top: 1040, fontSize: 52, fontWeight: 700, color: '#8b93a8'}}>SERVERS</div>
        {SERVERS.map((n, i) => {
          const live = n > 0;
          return (
            <div key={i} style={{position: 'absolute', left: 60, top: 1130 + i * 172, width: 960, height: 152, borderRadius: 30, background: live ? '#1f3a2a' : '#1f2330', border: `6px solid ${live ? '#4fe07a' : '#2c3142'}`, boxShadow: live ? `0 0 ${30 + blink * 40}px rgba(79,224,122,${0.35 + blink * 0.35})` : 'none', display: 'flex', alignItems: 'center', padding: '0 34px', boxSizing: 'border-box', opacity: live ? 1 : 0.75}}>
              <div style={{width: 34, height: 34, borderRadius: 20, background: live ? '#4fe07a' : '#4a5066', marginRight: 26, transform: live ? `scale(${1 + blink * 0.35})` : 'none'}} />
              <div style={{fontSize: 58, fontWeight: 700, color: live ? '#fff' : '#69708a', flex: 1}}>Server {i + 1}</div>
              <div style={{fontSize: 62, fontWeight: 700, color: live ? '#4fe07a' : '#69708a', marginRight: 28}}>{n} / 20</div>
              <div style={{fontSize: 46, fontWeight: 700, padding: '12px 30px', borderRadius: 20, background: live ? (click > 0 ? '#ffffff' : '#4fe07a') : '#2c3142', color: live ? '#12301c' : '#565d75', transform: live ? `scale(${1 - 0.12 * Math.sin(click * Math.PI)})` : 'none'}}>{live ? 'JOIN' : 'EMPTY'}</div>
            </div>
          );
        })}
      </div>
      <AbsoluteFill style={{background: '#fff4e0', opacity: sat(t, 4.2, 4.4)}} />
    </AbsoluteFill>
  );
};

const MonthCounter = ({t}) => {
  if (t < CUTS.s7b || t >= CUTS.s8a) return null;
  const lin = sat(t, EV.tlStart, EV.tlEnd);
  const month = Math.max(1, Math.round(lin * 96));
  const done = lin >= 1;
  const pop = done ? 1 + 0.16 * Math.sin(sat(t, EV.tlEnd, EV.tlEnd + 0.3) * Math.PI) : 1;
  return (
    <div style={{position: 'absolute', top: 210, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
      <div style={{fontFamily: 'Fredoka', fontWeight: 700, background: done ? '#ffc233' : '#ffffff', color: '#1b1114', border: '8px solid #1b1114', borderRadius: 40, padding: '8px 46px 12px', fontSize: 92, boxShadow: '0 12px 0 #1b1114', transform: `scale(${pop})`, minWidth: 520, textAlign: 'center'}}>
        MONTH {month}
      </div>
    </div>
  );
};

export const DURATION = times.duration;

export const Short = ({q = 1}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const canvasRef = useRef(null);
  const [handle] = useState(() => delayRender('fonts + world'));
  const [ready, setReady] = useState(false);
  const R = useRef(null);

  useEffect(() => {
    let dead = false;
    (async () => {
      await Promise.all([
        document.fonts.load('600 40px Fredoka'), document.fonts.load('700 40px Fredoka'), document.fonts.load('900 40px Montserrat'),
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
      R.current = {renderer, W, camera};
      setReady(true);
      continueRender(handle);
    })();
    return () => { dead = true; };
  }, []);

  useLayoutEffect(() => {
    if (!R.current) return;
    const {renderer, W, camera} = R.current;
    update(W, camera, t);
    renderer.render(W.scene, camera);
  }, [frame, ready]);

  // cream dip on location / time changes
  let dip = 0;
  for (const d of DIPS) dip = Math.max(dip, 1 - Math.abs(t - d) / 0.16);
  if (t >= 4.4) dip = Math.max(dip, 1 - sat(t, 4.4, 4.62));
  const flashback = t >= CUTS.s8b && t < CUTS.s9a;
  const final = sat(t, EV.lastBlock, EV.lastBlock + 0.25) * (1 - sat(t, EV.lastBlock + 0.25, EV.lastBlock + 0.9));

  return (
    <AbsoluteFill style={{background: '#000'}}>
      <canvas ref={canvasRef} style={{width, height, filter: flashback ? 'sepia(0.32) saturate(1.25) brightness(1.04)' : 'saturate(1.12) contrast(1.04)'}} />
      {/* vignette */}
      <AbsoluteFill style={{background: flashback ? 'radial-gradient(ellipse at 50% 45%, rgba(255,240,200,0) 45%, rgba(255,236,190,0.5) 100%)' : 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(20,10,30,0.42) 100%)'}} />
      <AbsoluteFill style={{background: '#fff3c4', opacity: final * 0.18}} />
      {t < 4.42 ? <GameMenu t={t} /> : null}
      <MonthCounter t={t} />
      <AbsoluteFill style={{background: '#fff4e0', opacity: clamp(dip)}} />
      <Captions t={t} />
    </AbsoluteFill>
  );
};
