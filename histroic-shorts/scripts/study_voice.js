// How a Short TALKS, measured in the browser pane while it plays without sound (nothing is downloaded or kept). For "It feels AI" at the end of lessons.md. A voice FILE of ours: scripts/voice_range.py.
// Open any youtube.com/shorts/... page and click once on it (a page may only listen after a click), paste this whole file into the JavaScript tool, then in the next calls:
//   listen(['LG27ZTzxHIw', ...])      starts the job (as long as the Shorts last, 45 s at most each); Object.keys(V).length says how far it is
//   Object.values(V).map(row).join('\n')     the table
//   say('LG27ZTzxHIw')                the words with their seconds, for our own reading (never copied into a script of ours)
//   Object.values(V).map(told).join('\n')    how it is told: words a sentence, how even they are, how often the speaker changes (YouTube marks that with >>)
// Pitch is in semitones, so a deep and a high voice can be compared. Music under the voice blurs it a little: compare films, don't trust one number to a decimal.
(() => {
  const RATE = 16000, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const P = () => document.querySelector('#shorts-player') || document.querySelector('#movie_player');
  const vid = () => P()?.querySelector('video') || document.querySelector('video');
  const V = (window.V = window.V || {}), caps = (window.__caps = window.__caps || []);
  if (!window.__capsOn) { window.__capsOn = 1; new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.name.includes('/api/timedtext')) caps.push(e.name); })).observe({ type: 'resource', buffered: true }); }
  const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))] : NaN; };
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };

  const textOf = async (id) => {
    const p = P(), mine = () => caps.find((u) => u.includes(`v=${id}`));
    for (let i = 0; i < 16 && !mine(); i++) { p.loadModule('captions'); await wait(400); try { p.setOption('captions', 'track', { languageCode: 'en' }); } catch (e) { /* not loaded yet */ } }
    if (!mine()) return [];
    return (await fetch(mine()).then((r) => r.json())).events.flatMap((e) => (e.segs || []).flatMap((s) => (s.utf8 || '').trim().split(/\s+/).filter(Boolean).map((x) => [(e.tStartMs + (s.tOffsetMs || 0)) / 1000, x])));
  };
  const sound = async (v, secs) => { // what the video would sound like, taken as it plays muted
    const ctx = new AudioContext({ sampleRate: RATE }); await ctx.resume();
    const src = ctx.createMediaStreamSource(v.captureStream()), node = ctx.createScriptProcessor(1024, 1, 1), out = new Float32Array(RATE * secs);
    let till = 0;
    node.onaudioprocess = (e) => { const x = e.inputBuffer.getChannelData(0), at = Math.round(v.currentTime * RATE) - x.length; if (!v.paused && at >= 0 && at + x.length < out.length) { out.set(x, at); till = at + x.length; } };
    src.connect(node); node.connect(ctx.destination);
    const end = Math.min(secs, v.duration) - 0.25; let stuck = 0, last = -1;
    while (v.currentTime < end && stuck < 40) { await wait(250); if (v.currentTime < last - 1) break; stuck = v.currentTime === last ? stuck + 1 : 0; last = v.currentTime; if (v.paused) v.play().catch(() => {}); }
    node.disconnect(); src.disconnect(); await ctx.close();
    return out.subarray(0, till);
  };
  const pitch = (x) => { // every 10 ms: [semitones over 55 Hz or null, level in dB]
    const N = 640, lo = Math.round(RATE / 420), hi = Math.round(RATE / 75), r = [];
    let y1 = 0, x1 = 0; const h = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { y1 = 0.94 * (y1 + x[i] - x1); x1 = x[i]; h[i] = y1; } // (bass out: a level a phone would play)
    for (let s = 0; s + N + hi < x.length; s += 160) {
      let e0 = 0, eh = 0; for (let i = 0; i < N; i++) { e0 += x[s + i] ** 2; eh += h[s + i] ** 2; }
      const db = 10 * Math.log10(eh / N + 1e-9); let best = 0; const c = new Float32Array(hi + 1);
      if (e0 / N > 1e-6) for (let l = lo; l <= hi; l++) { let a = 0, b = 0; for (let i = 0; i < N; i += 2) { a += x[s + i] * x[s + i + l]; b += x[s + i + l] ** 2; } c[l] = (2 * a) / (e0 / 1 + 2 * b + 1e-9) * 1; if (c[l] > best) best = c[l]; }
      let at = 0; if (best > 0.3) for (let l = lo + 1; l < hi; l++) if (c[l] > 0.88 * best && c[l] >= c[l - 1] && c[l] >= c[l + 1]) { at = l; break; }
      r.push([at ? 12 * Math.log2(RATE / at / 55) : null, db]);
    }
    return r;
  };

  window.listen = async (ids, secs = 45) => {
    for (const id of ids) {
      if (V[id]?.w) continue;
      try {
        const pl = P(); pl.mute(); pl.loadVideoById(id);
        for (let i = 0; i < 80; i++) { await wait(250); if (pl.getVideoData?.().video_id === id && vid()?.readyState >= 3 && vid().duration > 1 && !vid().paused) break; }
        const t = pl.getVideoData().title, w = await textOf(id), v = vid(); v.muted = true; v.loop = false; v.playbackRate = 1; v.currentTime = 0; await wait(300); await Promise.race([v.play().catch(() => {}), wait(4000)]); if (!(v.duration > 1)) { V[id] = { id, err: 'would not play', w: [] }; continue; }
        const x = await sound(v, secs), f = pitch(x);
        V[id] = { id, t, len: v.duration, w, f, got: x.length / RATE };
      } catch (e) { V[id] = { id, err: String(e) }; }
    }
    return 'done';
  };
  window.stats = (s) => {
    const w = s.w.filter((x) => !/^[\[(>♪]/.test(x[1])), T = Math.min(s.got, w.length ? w[w.length - 1][0] + 0.4 : 0), W = w.filter((x) => x[0] < T);
    const one = W.map((x, i) => { // each word: its own pitch and level
      const a = Math.round(x[0] * 100), b = Math.round(Math.min(x[0] + 0.55, W[i + 1]?.[0] ?? T) * 100), g = s.f.slice(a, Math.max(b, a + 8)), p = g.map((y) => y[0]).filter((y) => y !== null);
      return { t: x[0], x: x[1], p: p.length > 5 ? q(p, 0.5) : null, top: p.length > 5 ? q(p, 0.9) : null, db: q(g.map((y) => y[1]), 0.85) };
    });
    const ps = one.map((o) => o.p).filter((y) => y !== null), db = one.map((o) => o.db), mp = q(ps, 0.5), md = q(db, 0.5);
    const pace = []; for (let t = 0; t + 2 <= T; t += 1) pace.push(W.filter((x) => x[0] >= t && x[0] < t + 2).length / 2);
    const st = one.filter((o) => o.t < (W[0]?.[0] ?? 0) + 2), hop = ps.slice(1).map((y, i) => Math.abs(y - ps[i]));
    return { n: W.length, wps: W.length / (T - W[0][0]), paceMin: q(pace, 0.1), paceMax: q(pace, 0.9), hz: 55 * 2 ** (mp / 12), range: q(ps, 0.9) - q(ps, 0.1), psd: sd(ps), hop: mean(hop), high: (one.filter((o) => o.top !== null && o.top > mp + 5).length / one.length) * 100, lev: q(db, 0.9) - q(db, 0.1), lsd: sd(db),
      p0: q(st.map((o) => o.p).filter((y) => y !== null), 0.5) - mp, l0: q(st.map((o) => o.db), 0.5) - md, gaps: (W.slice(1).filter((x, i) => x[0] - W[i][0] > 0.75).length / T) * 10, marks: s.w.filter((x) => /^[\[>♪]/.test(x[1])).map((x) => x[1]).join(' ') };
  };
  window.told = (s) => { const t = (s.w || []).map((x) => x[1]).join(' '), a = t.replace(/>>/g, '').split(/[.!?]+\s/).map((x) => x.trim().split(/\s+/).length).filter((x) => x > 1); return a.length ? `${s.id} | ${a.length} sentences, ${mean(a).toFixed(1)} words each (spread ${sd(a).toFixed(1)}) | speaker changes ${(t.match(/>>/g) || []).length} | ${s.t}` : `${s.id} | no sentences`; };
  window.row = (s) => { if (s.err || !s.w?.length) return `${s.id} | ${s.err || 'no words'} | ${s.t}`; const a = stats(s), n = (x, d = 1) => (x == null || isNaN(x) ? '-' : x.toFixed(d)); return `${s.id} | ${n(s.len, 0)} s, heard ${n(s.got, 0)} | ${a.n} words ${n(a.wps, 2)}/s (slow ${n(a.paceMin)} fast ${n(a.paceMax)}) | ${n(a.hz, 0)} Hz, range ${n(a.range)}, sd ${n(a.psd)}, word to word ${n(a.hop)}, high words ${n(a.high, 0)}% | level range ${n(a.lev)} sd ${n(a.lsd)} | start: pitch ${n(a.p0)} level ${n(a.l0)} | long gaps ${n(a.gaps)}/10 s | ${a.marks} | ${s.t}`; };
  window.say = (id) => V[id].w.map((x, i, a) => (i % 12 === 0 ? `\n${x[0].toFixed(1)} ` : ' ') + x[1]).join('');
  return 'ready';
})();
