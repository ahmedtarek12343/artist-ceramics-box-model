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

// ---------- shot 1: big "players online" counter ----------
const HookHud = ({t}) => {
  if (t >= 4.4) return null;
  const live = t >= CUTS.s1b;
  const pop = live ? lerp(1.5, 1, outBack(sat(t, CUTS.s1b, CUTS.s1b + 0.3))) : 1;
  const badge = outBack(sat(t, 1.2, 1.45));
  const blink = 0.5 + 0.5 * Math.sin(t * 12);
  return (
    <div style={{position: 'absolute', top: 170, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: 'Fredoka', fontWeight: 700}}>
      <div style={{background: 'rgba(18,20,30,0.82)', border: `8px solid ${live ? '#4fe07a' : '#1b1114'}`, borderRadius: 44, padding: '14px 54px 20px', textAlign: 'center', transform: `scale(${pop})`, boxShadow: live ? `0 0 ${40 + blink * 60}px rgba(79,224,122,0.8)` : '0 12px 0 #1b1114'}}>
        <div style={{fontSize: 54, color: '#aab2c8', letterSpacing: 3}}>PLAYERS ONLINE</div>
        <div style={{fontSize: 210, lineHeight: 1, color: live ? '#4fe07a' : '#6f7892'}}>{live ? 1 : 0}</div>
      </div>
      {!live ? (
        <div style={{marginTop: 26, background: '#e8483f', color: '#fff', border: '8px solid #1b1114', borderRadius: 30, padding: '8px 36px 12px', fontSize: 64, transform: `scale(${badge}) rotate(-3deg)`, boxShadow: '0 10px 0 #1b1114'}}>LAST PLAYED: 8 YEARS AGO</div>
      ) : null}
    </div>
  );
};

// ---------- in-game player list ----------
const PlayerList = ({t}) => {
  const hidden = t < 4.6 || (t >= CUTS.s7a && t < CUTS.s8a) || (t >= CUTS.s8b && t < CUTS.s9a) || t >= 45.85;
  if (hidden) return null;
  const known = t >= EV.leoTag;
  const flash = known ? 1 - sat(t, EV.leoTag, EV.leoTag + 0.6) : 0;
  const row = {display: 'flex', alignItems: 'center', gap: 16, padding: '6px 0'};
  const dot = {width: 22, height: 22, borderRadius: 12, background: '#4fe07a'};
  return (
    <div style={{position: 'absolute', top: 150, left: 36, width: 400, background: 'rgba(18,20,30,0.72)', border: '6px solid #1b1114', borderRadius: 28, padding: '14px 24px 16px', fontFamily: 'Fredoka', fontWeight: 600, color: '#fff', fontSize: 38, boxSizing: 'border-box'}}>
      <div style={{fontSize: 28, color: '#aab2c8', letterSpacing: 2, marginBottom: 4}}>PLAYERS  2 / 20</div>
      <div style={row}><div style={dot} /><div>Guest_4471</div><div style={{fontSize: 24, background: '#3d7fe0', borderRadius: 10, padding: '2px 10px'}}>YOU</div></div>
      <div style={{...row, transform: `scale(${1 + flash * 0.18})`, transformOrigin: '0 50%'}}><div style={dot} /><div style={{color: known ? '#ffe03a' : '#ffffff'}}>{known ? 'Leo' : '???'}</div></div>
    </div>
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
  if (t >= CUTS.s1b) dip = Math.max(dip, 0.85 * (1 - sat(t, CUTS.s1b, CUTS.s1b + 0.14)));
  const flashback = t >= CUTS.s8b && t < CUTS.s9a;
  const final = sat(t, EV.lastBlock, EV.lastBlock + 0.25) * (1 - sat(t, EV.lastBlock + 0.25, EV.lastBlock + 0.9));

  return (
    <AbsoluteFill style={{background: '#000'}}>
      <canvas ref={canvasRef} style={{width, height, filter: flashback ? 'sepia(0.32) saturate(1.25) brightness(1.04)' : 'saturate(1.12) contrast(1.04)'}} />
      {/* vignette */}
      <AbsoluteFill style={{background: flashback ? 'radial-gradient(ellipse at 50% 45%, rgba(255,240,200,0) 45%, rgba(255,236,190,0.5) 100%)' : 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(20,10,30,0.42) 100%)'}} />
      <AbsoluteFill style={{background: '#fff3c4', opacity: final * 0.18}} />
      <HookHud t={t} />
      <PlayerList t={t} />
      <MonthCounter t={t} />
      <AbsoluteFill style={{background: '#fff4e0', opacity: clamp(dip)}} />
      <Captions t={t} />
    </AbsoluteFill>
  );
};
