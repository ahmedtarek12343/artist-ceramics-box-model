// How a Short starts and moves, measured from its own frames in the browser pane (nothing is downloaded or kept). For "How the big ones start" (lessons.md).
// Open any youtube.com/shorts/... page, paste this whole file into the JavaScript tool, then in the next calls:
//   study(['LG27ZTzxHIw', ...])        starts the job (about 20 s a Short); Object.keys(S).length says how far it is
//   Object.values(S).map(line).join('\n')   the table: first cut, pictures, camera
//   sheet(['LG27ZTzxHIw', ...], [0, .3, .6, 1, 1.5, 2, 2.5, 3])   covers the page with their frames at those seconds: take a screenshot; sheet() takes it away
//   shots('LG27ZTzxHIw')               every shot: from, seconds, zoom in %, travel in % of the width, how it was joined
// A file of ours works too: open it in the pane from a local server (same page for the video and this script) and study(['this']).
// ponytail: the camera is the one move most of the picture makes between two frames 0.1 s apart; a flat empty wall or a crowd filling the frame fools it, so look at the sheet too.
(() => {
  const W = 108, H = 192, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const X = canvas(W, H).getContext('2d', { willReadFrequently: true }), TC = canvas(180, 320), T = TC.getContext('2d');
  const P = () => document.querySelector('#shorts-player') || document.querySelector('#movie_player');
  const vid = () => P()?.querySelector('video') || document.querySelector('video');
  const med = (a) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)] ?? 0;
  const S = (window.S = window.S || {});

  const frame = (v) => { // grey picture + coarse colours
    X.drawImage(v, 0, 0, W, H);
    const d = X.getImageData(0, 0, W, H).data, g = new Float32Array(W * H), c = new Float32Array(64);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) { g[i] = 0.3 * d[j] + 0.59 * d[j + 1] + 0.11 * d[j + 2]; c[(d[j] >> 6) * 16 + (d[j + 1] >> 6) * 4 + (d[j + 2] >> 6)] += 1 / g.length; }
    return { g, c };
  };
  const half = (g, w, h) => { const a = w >> 1, b = h >> 1, o = new Float32Array(a * b); for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) { const i = 2 * y * w + 2 * x; o[y * a + x] = (g[i] + g[i + 1] + g[i + w] + g[i + w + 1]) / 4; } return o; };
  const solve = (M, v) => { // 4 x 4, Gauss
    const A = [0, 1, 2, 3].map((i) => [...M.slice(4 * i, 4 * i + 4), v[i]]);
    for (let i = 0; i < 4; i++) { A[i][i] += 1e-6; for (let j = i + 1; j < 4; j++) { const f = A[j][i] / A[i][i]; for (let k = i; k < 5; k++) A[j][k] -= f * A[i][k]; } }
    const x = [0, 0, 0, 0]; for (let i = 3; i >= 0; i--) { let s = A[i][4]; for (let j = i + 1; j < 4; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; } return x;
  };
  const fit = (A, B, w, h, p) => { // zoom, roll, travel that turn picture A into B (robust, so captions and people count less); p = [zoom, roll, x, y] in half widths
    const s = w / 2; let res = 99;
    for (let it = 0; it < 7; it++) {
      const M = new Float64Array(16), v = new Float64Array(4); let sr = 0, n = 0;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const u = (x - w / 2) / s, q = (y - h / 2) / s, x2 = x + (p[0] * u - p[1] * q + p[2]) * s, y2 = y + (p[1] * u + p[0] * q + p[3]) * s;
        if (x2 < 1 || y2 < 1 || x2 >= w - 2 || y2 >= h - 2) continue;
        const xi = x2 | 0, yi = y2 | 0, fx = x2 - xi, fy = y2 - yi, k = yi * w + xi;
        const r = A[y * w + x] - ((1 - fy) * ((1 - fx) * B[k] + fx * B[k + 1]) + fy * ((1 - fx) * B[k + w] + fx * B[k + w + 1]));
        const gx = (B[k + 1] - B[k - 1]) / 2, gy = (B[k + w] - B[k - w]) / 2, wt = 1 / (1 + (r / 12) ** 2), J = [(gx * u + gy * q) * s, (gy * u - gx * q) * s, gx * s, gy * s];
        for (let i = 0; i < 4; i++) { v[i] += wt * J[i] * r; for (let j = 0; j < 4; j++) M[4 * i + j] += wt * J[i] * J[j]; }
        sr += Math.min(60, Math.abs(r)); n++;
      }
      if (n < w * h * 0.25) return 99;
      res = sr / n; const d = solve(M, v); for (let i = 0; i < 4; i++) p[i] += Math.max(-0.15, Math.min(0.15, d[i]));
      if (Math.abs(d[0]) + Math.abs(d[2]) + Math.abs(d[3]) < 4e-4) break;
    }
    return res;
  };
  const pair = (a, b) => { // the camera between two frames, and what is left after it
    const A2 = half(a.g, W, H), B2 = half(b.g, W, H), A4 = half(A2, W / 2, H / 2), B4 = half(B2, W / 2, H / 2), p = [0, 0, 0, 0];
    fit(A4, B4, W / 4, H / 4, p); fit(A2, B2, W / 2, H / 2, p); const r = fit(a.g, b.g, W, H, p);
    let h = 0; for (let i = 0; i < 64; i++) h += Math.abs(a.c[i] - b.c[i]) / 2;
    return { z: p[0], x: p[2] / 2, y: p[3] / 2, r, h };
  };
  const seek = (v, t) => new Promise((ok) => { let done; const f = () => { if (!done) { done = 1; v.removeEventListener('seeked', f); ok(); } }; v.addEventListener('seeked', f); setTimeout(f, 5000); v.currentTime = t; });

  window.study = async (ids, seconds = 30) => {
    for (const id of ids) {
      if (S[id]?.p) continue;
      try {
        const pl = P();
        if (id !== 'this' && pl) { pl.mute(); pl.loadVideoById(id); for (let i = 0; i < 60; i++) { await wait(250); if (pl.getVideoData?.().video_id === id && vid()?.readyState >= 2 && vid().duration > 1) break; } }
        const v = vid(); v.muted = true; v.pause(); pl?.pauseVideo?.();
        const len = v.duration, end = Math.min(seconds, len - 0.15), pics = {}, pairs = []; let last;
        for (let k = 0; k / 10 <= end; k++) {
          await seek(v, k / 10 + 0.02); if (k === 0) { await wait(200); await seek(v, 0.03); }
          const f = frame(v); if (last) pairs.push(pair(last, f)); last = f;
          if (k <= 35 || k % 5 === 0) { T.drawImage(v, 0, 0, 180, 320); pics[(k / 10).toFixed(1)] = TC.toDataURL('image/jpeg', 0.72); }
        }
        S[id] = { id, t: pl?.getVideoData?.().title || document.title, len, w: v.videoWidth, h: v.videoHeight, p: pairs, pics };
      } catch (e) { S[id] = { id, err: String(e) }; }
    }
    return 'done';
  };
  // shots: a cut is a jump the camera cannot explain; a join is a stretch of 0.3 s or more in which the picture is only blur or something in front of the lens
  window.cutsOf = (s) => {
    const p = s.p, hard = p.map((q, i) => { const near = [...p.slice(Math.max(0, i - 4), i), ...p.slice(i + 1, i + 5)].map((x) => x.r); return (q.r > 15 && q.h > 0.16 && q.r > 1.6 * med(near)) || q.r > 27 || (q.h > 0.42 && q.r > 11); });
    const cuts = []; for (let i = 0; i < p.length; i++) if (hard[i]) { let j = i; while (hard[j + 1]) j++; cuts.push({ t: (i + 1) / 10, n: j - i + 1, to: (j + 1) / 10 }); i = j; } return cuts;
  };
  window.shotsOf = (s) => {
    const c = cutsOf(s), end = s.p.length / 10, edges = [{ t: 0, to: 0, n: 0 }, ...c, { t: end, to: end, n: 0 }], out = [];
    for (let i = 0; i + 1 < edges.length; i++) {
      const a = Math.round(edges[i].to * 10), b = Math.round(edges[i + 1].t * 10) - 1, q = s.p.slice(a, b), sec = Math.max(0.1, (b - a + 1) / 10);
      const z = q.reduce((m, x) => m * (1 + x.z), 1), fast = q.length ? Math.max(...q.map((x) => Math.abs(x.z))) * 10 : 0;
      out.push({ from: edges[i].to, sec, zoom: 100 * (z - 1), fast: 100 * fast, x: 100 * q.reduce((m, x) => m + x.x, 0), y: 100 * q.reduce((m, x) => m + x.y, 0), alive: q.length ? med(q.map((x) => x.r)) : 0, join: edges[i].n });
    }
    return out;
  };
  window.shots = (id) => shotsOf(S[id]).map((x) => `${x.from.toFixed(1)}s for ${x.sec.toFixed(1)}s | zoom ${x.zoom.toFixed(0)}% (fastest ${x.fast.toFixed(0)}%/s) | travel ${x.x.toFixed(0)}, ${x.y.toFixed(0)}% | inside ${x.alive.toFixed(1)} | join ${x.join}`).join('\n');
  window.line = (s) => {
    if (!s.p) return `${s.id} | ${s.err}`;
    const q = shotsOf(s), L = q.map((x) => x.sec), end = s.p.length / 10, moving = q.filter((x) => Math.abs(x.zoom) / x.sec > 3 || Math.hypot(x.x, x.y) / x.sec > 4).length;
    const ins = q.filter((x) => x.zoom > 3).length, outs = q.filter((x) => x.zoom < -3).length, punch = q.filter((x) => x.fast > 45).length, joins = q.filter((x) => x.join > 2).length;
    return `${s.id} | ${s.t.slice(0, 60)} | ${s.len.toFixed(0)}s | first cut ${q[1] ? q[1].from.toFixed(1) : 'none'} | pictures in 3s ${q.filter((x) => x.from < 3).length}, in ${end.toFixed(0)}s ${q.length} | middle shot ${med(L).toFixed(1)}s, longest ${Math.max(...L).toFixed(1)}s | camera moves in ${Math.round((100 * moving) / q.length)}% (in ${ins}, out ${outs}, fast zoom ${punch}) | joins ${joins} | first shot zoom ${q[0].zoom.toFixed(0)}% in ${q[0].sec.toFixed(1)}s`;
  };
  window.sheet = (ids, times, wide = 100) => {
    document.querySelector('#zz')?.remove(); if (!ids) return 'gone';
    const o = Object.assign(document.createElement('div'), { id: 'zz' }); o.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#111;overflow:auto;color:#fff;font:11px sans-serif';
    for (const id of ids) {
      const r = document.createElement('div'); r.style.cssText = 'display:flex;gap:2px;margin:2px;align-items:flex-start';
      for (const t of times) { const src = S[id]?.pics?.[t.toFixed(1)], c = document.createElement('div'); c.style.cssText = `position:relative;width:${wide}px;height:${(wide * 16) / 9}px;background:#333;flex:none`; if (src) { const m = new Image(); m.src = src; m.style.cssText = 'width:100%;height:100%;object-fit:contain'; c.append(m); } const l = document.createElement('span'); l.textContent = t.toFixed(1) + (t === times[0] ? ' ' + id : ''); l.style.cssText = 'position:absolute;left:0;top:0;background:#000b;padding:1px 3px'; c.append(l); r.append(c); }
      o.append(r);
    }
    document.body.append(o); return ids.length + ' rows';
  };
})(); 'ready';
