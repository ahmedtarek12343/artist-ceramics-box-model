// Count any YouTube channel from its public pages, no sign-in. For "Before every video: count first" (lessons.md).
// Open any youtube.com page in the browser pane, paste this whole file into the JavaScript tool, then in the next calls:
//   window.__n.text || window.__n.left            the table when it is ready, else how many videos are still to read (1 to 2 s each)
//   (await comments('fNDhPxaqsS0')).join('\n')    the first 20 or so comments of a Short, as text
//   found()                                       on a search page (/results?search_query=...): all it shows and the MIDDLE of it (uploads younger than a day don't count). This month: &sp=EgQIBBAJ Shorts, &sp=EgQIBBAB videos
//   await chan('@ioralab', ['shorts', 'videos'])  what a channel has, from its own lists, and when it opened
//   Slowly: after about ten quick calls YouTube stops answering ("Failed to fetch"). Wait, then open the pages one by one. Never work around a captcha.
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
  const c = (JSON.stringify(json(h, 'ytInitialData = ')).match(/"text":"Comments"\}\]\},"contextualInfo":\{"runs":\[\{"text":"([^"]+)"/) || [])[1] || '0'; // the Short's own panel: "View N comments" is often the NEXT Short's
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
const walk = (x, on) => { // every video or Short in YouTube's page data, once each: on(id, text)
  if (!x || typeof x !== 'object') return;
  const s = x.shortsLockupViewModel, v = x.videoRenderer, l = x.lockupViewModel;
  if (s) return on((JSON.stringify(s).match(/"videoId":"([\w-]{11})"/) || [])[1], (s.accessibilityText || '').replace(' - play Short', ''));
  if (v) return on(v.videoId, [v.viewCountText?.simpleText, v.publishedTimeText?.simpleText, v.lengthText?.simpleText, v.title?.runs?.map((r) => r.text).join(''), v.ownerText?.runs?.[0]?.text].join(' | '));
  if (l) return on(l.contentId, [...[...JSON.stringify(l).matchAll(/"text":\{"content":"([^"]+)"/g)].map((m) => m[1]), l.metadata?.lockupMetadataViewModel?.title?.content].join(' | '));
  for (const k in x) walk(x[k], on);
};
const views = (t) => { const m = t.match(/([\d.,]+)( thousand| million|K|M)? views?/); return m ? parseFloat(m[1].replace(/,/g, '')) * ({ ' thousand': 1e3, K: 1e3, ' million': 1e6, M: 1e6 }[m[2]] || 1) : 0; };
window.found = () => {
  const all = {}; walk(ytInitialData, (id, t) => (all[id] = t));
  const r = Object.entries(all).map(([id, t]) => [views(t), t, id]).sort((a, b) => b[0] - a[0]);
  const old = r.filter((x) => !/(hour|minute|second)s? ago/.test(x[1])).map((x) => x[0]);
  return `${r.length} found; ${old.length} at least a day old: middle ${middle(old)}, over 100K ${old.filter((v) => v >= 1e5).length}\n` + r.map((x) => x.join(' | ')).join('\n');
};
window.chan = async (h, tabs = ['shorts']) => {
  const a = await page(`/${h}/about`), g = (re) => (a.match(re) || [])[1] || '?', all = {};
  for (const tab of tabs) {
    await new Promise((r) => setTimeout(r, 900));
    const t = (json(await page(`/${h}/${tab}`), 'ytInitialData = ').contents?.twoColumnBrowseResultsRenderer?.tabs || []).find((x) => x.tabRenderer?.selected)?.tabRenderer;
    if (t && new RegExp(tab, 'i').test(t.title || '')) walk(t.content, (id, s) => (all[id] = s)); // a channel without that tab answers with its home page
  }
  return `${h}: ${g(/"subscriberCountText":"([^"]+)"/)}, ${g(/"videoCountText":"([^"]+)"/)}, ${g(/"viewCountText":"([^"]+)"/)}, ${g(/"joinedDateText":\{"content":"([^"]+)"/)}\n` + Object.entries(all).map(([id, s]) => `${s} | ${id}`).join('\n');
};
/^\/(shorts\/|results)/.test(location.pathname) || count(['@HeroicStandard'], 20); 'started';
