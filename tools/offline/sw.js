// Lets the game open and play without a connection. Online, everything still comes from the server first, so updates arrive at once.
const V = 'game-1', FILES = __FILES__, HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com']
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.add('/')).catch(() => {})) })
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== V) await caches.delete(k)
  await self.clients.claim()
})()))
const keep = async (key, r) => { if (r.status === 200 || r.type === 'opaque') { const c = await caches.open(V); await c.put(key, r.clone()).catch(() => {}) } return r }
const slow = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))])
/** Part of a saved file, which is how phones ask for sound. */
async function part(r, range) {
  const b = await r.arrayBuffer(), m = /bytes=(\d*)-(\d*)/.exec(range), from = m[1] ? +m[1] : b.byteLength - +m[2], to = m[1] && m[2] ? Math.min(+m[2], b.byteLength - 1) : b.byteLength - 1
  return new Response(b.slice(from, to + 1), { status: 206, headers: { 'Content-Type': r.headers.get('Content-Type') || '', 'Content-Range': `bytes ${from}-${to}/${b.byteLength}`, 'Content-Length': String(to - from + 1), 'Accept-Ranges': 'bytes' } })
}
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), mine = u.origin === location.origin
  if (q.method !== 'GET' || (!mine && !HOSTS.includes(u.host)) || u.pathname.startsWith('/_vercel') || u.pathname === '/sw.js') return
  if (q.mode === 'navigate') { if (u.pathname.startsWith('/t/')) return; e.respondWith(slow(fetch(q), 6000).then(r => u.pathname === '/' && r.ok && !r.redirected ? keep('/', r) : r).catch(async () => (await caches.match('/')) || Response.error())); return }
  const key = mine ? u.pathname : q.url, range = q.headers.get('range')
  if (!mine || u.pathname.startsWith('/assets/')) { e.respondWith(caches.match(key).then(r => r || fetch(q).then(n => keep(key, n)))); return }   // these names change whenever their content does
  e.respondWith(caches.match(key).then(old => { const net = fetch(q).then(r => range ? r : keep(key, r)); return old ? slow(net, 2500) : net }).catch(async () => {   // a weak signal must not hold back a picture that is already saved
     const r = await caches.match(key); return !r ? Response.error() : range ? part(r, range) : r }))
})
/** The page asks for the rest of the game once it is quiet. Answers with how much is saved. */
self.addEventListener('message', e => { if (e.data !== 'save') return; e.waitUntil((async () => {
  const c = await caches.open(V), have = new Map((await c.keys()).map(k => [new URL(k.url).pathname, k])), tags = JSON.parse(await (await c.match('/_tags'))?.text() || '{}'); let bad = 0
  for (const [f, h] of FILES) { if (have.has(f) && (f.startsWith('/assets/') || tags[f] === h)) continue; try { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw 0; await c.put(f, r); tags[f] = h } catch { bad++ } }
  const names = new Set(FILES.map(f => f[0])); for (const [p, k] of have) if (p.startsWith('/assets/') && new URL(k.url).origin === location.origin && !names.has(p)) await c.delete(k)
  await c.put('/_tags', new Response(JSON.stringify(tags))); e.source?.postMessage({ offline: !bad })
})()) })
