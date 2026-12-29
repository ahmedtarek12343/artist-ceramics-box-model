// Count any YouTube channel from its public pages, no sign-in. For "Before every video: count first" (lessons.md).
// Open any youtube.com page in the browser pane, paste this whole file into the JavaScript tool, then in the next calls:
//   window.__n.text || window.__n.left            the table when it is ready, else how many videos are still to read (1 to 2 s each)
//   (await comments('fNDhPxaqsS0')).join('\n')    the first 20 or so comments of a Short, as text
//   await words()                                 what a Short says: open the Short itself first, then paste (captions needed; for our own reading, never copy them)
// Change the channels on the last line first. Ages use the upload time WITH its zone: the owner is in Egypt (UTC+2), and Git Bash prints that as "EST".
const page = (u) => fetch(u, { credentials: 'omit' }).then((r) => r.text());
const json = (h, key) => { // the {...} after key, cut by counting braces
  let s = h.slice(h.indexOf('{', h.indexOf(key))), d = 0, q = false, e = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (e) e = false; else if (c === '\\') e = true; else if (c === '"') q = false; }
    else if (c === '"') q = true; else if (c === '{') d++; else if (c === '}' && !--d) return JSON.parse(s.slice(0, i + 1));
  }
};
const middle = (a) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
const oneShort = async (id) => {
  const h = await page('/shorts/' + id), p = json(h, 'ytInitialPlayerResponse = '), m = p.microformat.playerMicroformatRenderer;
  const c = (JSON.stringify(json(h, 'ytInitialData = ')).match(/View ([\d.,KM]+) comments?/) || [])[1] || '0';
  return { id, t: p.videoDetails.title, v: +m.viewCount, l: +(m.likeCount || 0), c, s: +p.videoDetails.lengthSeconds, h: (Date.now() - Date.parse(m.uploadDate)) / 36e5 };
};
const count = async (handles, n) => {
  const N = (window.__n = { left: 0, text: '' }), out = [];
  for (const h of handles) {
    const a = await page(`/${h}/about`), g = (re) => (a.match(re) || [])[1] || '?';
    const ids = [...new Set([...JSON.stringify(json(await page(`/${h}/shorts`), 'ytInitialData = ')).matchAll(/"reelWatchEndpoint":\{"videoId":"([\w-]{11})"/g)].map((x) => x[1]))].slice(0, n);
    const vs = []; N.left = ids.length;
    for (const id of ids) { try { vs.push(await oneShort(id)); } catch (e) { out.push(`  could not read ${id}: ${e}`); } N.left--; }
    const v = vs.map((x) => x.v);
    out.push(`${h}: ${g(/"subscriberCountText":"([^"]+)"/)}, ${g(/"videoCountText":"([^"]+)"/)}, joined ${g(/"joinedDateText":\{"content":"Joined ([^"]+)"/)} | last ${vs.length}: middle ${middle(v)}, best ${Math.max(...v)}, over 100K ${v.filter((x) => x >= 1e5).length}`);
    vs.forEach((x) => out.push(`  ${x.v} | ${((100 * x.l) / x.v).toFixed(1)} likes per 100 | ${x.c} comments | ${x.s} s | ${x.h < 72 ? x.h.toFixed(0) + ' hours' : (x.h / 24).toFixed(0) + ' days'} old | ${x.t} | ${x.id}`));
  }
  N.text = out.join('\n');
};
window.comments = async (id) => {
  const h = await page('/shorts/' + id), k = (n) => h.match(new RegExp(`"${n}":"([^"]+)"`))[1];
  const tokens = new Set([...JSON.stringify(json(h, 'ytInitialData = ')).matchAll(/"continuationCommand":\{"token":"([^"]+)"/g)].map((m) => m[1]));
  for (const continuation of tokens) for (const ep of ['next', 'browse']) {
    const r = await fetch(`/youtubei/v1/${ep}?prettyPrint=false&key=${k('INNERTUBE_API_KEY')}`, { method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: k('INNERTUBE_CLIENT_VERSION'), hl: 'en' } }, continuation }) }).then((x) => x.text());
    const c = [...r.matchAll(/"properties":\{"commentId":"[^"]+","content":\{"content":"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1].replace(/\\n/g, ' '));
    if (c.length) return c;
  }
  return [];
};
window.words = async () => { // YouTube empties its own list of loaded files, so the captions are caught as they load
  const P = () => document.querySelector('#shorts-player') || document.querySelector('#movie_player'), wait = (ms) => new Promise((r) => setTimeout(r, ms)); let u;
  new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.name.includes('/api/timedtext')) u = e.name; })).observe({ type: 'resource', buffered: true });
  for (let i = 0; i < 20 && !P()?.mute; i++) await wait(300);
  const p = P(); p.mute(); p.playVideo();
  for (let i = 0; i < 20 && !u; i++) { p.loadModule('captions'); await wait(500); try { p.setOption('captions', 'track', { languageCode: 'en' }); } catch (e) { /* not loaded yet */ } }
  p.pauseVideo(); if (!u) return 'no captions';
  const w = (await fetch(u).then((r) => r.json())).events.flatMap((e) => (e.segs || []).flatMap((s) => (s.utf8 || '').trim().split(/\s+/).filter(Boolean).map((x) => [(e.tStartMs + (s.tOffsetMs || 0)) / 1000, x])));
  return `${w.length} words, ${(w.length / (w[w.length - 1][0] - w[0][0] + 0.3)).toFixed(2)} a second: ${w.map((x) => x[1]).join(' ')}`;
};
location.pathname.startsWith('/shorts/') || count(['@HeroicStandard'], 20); 'started';
