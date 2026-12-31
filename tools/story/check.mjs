// Walks every story as a graph. Fails if a node is missing or cannot be reached, if two answers to a
// decision lead to the same place, if any path has no ending, or if a line would play with nobody on screen.
import { existsSync, statSync } from 'node:fs'
import { TALES } from '../../src/story/tales/index.js'
import { REELS } from '../../src/story/reels.js'
const bad = [], root = new URL('../../', import.meta.url)
for (const T of TALES) {
  const N = T.nodes, at = id => `${T.id}/${id}`, outs = t => typeof t === 'string' ? [t] : (t || []).map(x => x[1]), seen = new Set(), edges = {}
  const line = (l, id, film) => { const [w, , , , shot] = l; if (w !== 'n' && w !== 'me' && !T.cast[w]) bad.push(`${at(id)}: "${w}" is not in this story`); if (film) { if (shot !== '+' && !REELS[film]?.shots[shot]) bad.push(`${at(id)}: film ${film} has no shot "${shot}"`) } else if (w === 'n' && shot !== 'me' && !T.cast[shot]) bad.push(`${at(id)}: a narrator line shows nobody: ${l[1].slice(0, 40)}`) }
  const flags = new Set(['won', 'lost', 'wasout', 'w']), used = []
  for (const [id, n] of Object.entries(N)) {
    (n.s || []).forEach(l => { line(l, id, n.film); if (l[2]) used.push([id, l[2]]) }); const m = n.m; for (const k of ['mid', 'win', 'lose']) (m?.[k] || []).forEach(l => line(l, id))
    const o = n.d?.o || []; o.forEach(q => { line(q[4], id); (q[3]?.set || []).forEach(f => flags.add(f)) }); (m?.midD?.o || []).forEach(q => { line(q.say, id); (q.fx.set || []).forEach(f => flags.add(f)) })
    if (o.length && new Set(o.map(q => q[2])).size !== o.length) bad.push(`${at(id)}: two answers go to the same place`)
    if (m && !n.end) { if (!n.win || !n.lose) bad.push(`${at(id)}: a match needs win and lose`); if (!m.final && !(m.win && m.lose) && ![...outs(n.win), ...outs(n.lose)].every(e => N[e]?.end)) bad.push(`${at(id)}: no scene after the match`) }
    edges[id] = [...o.map(q => q[2]), ...outs(n.to), ...outs(n.win), ...outs(n.lose)]; edges[id].forEach(e => N[e] || bad.push(`${at(id)}: goes to "${e}", which does not exist`)); for (const t of [n.to, n.win, n.lose]) if (Array.isArray(t)) t.forEach(x => x[0] && used.push([id, x[0]]))
    if (!edges[id].length && !n.end) bad.push(`${at(id)}: a dead end`)
  }
  used.forEach(([id, c]) => c.split('&').forEach(f => flags.has(f.replace('!', '')) || bad.push(`${at(id)}: waits for "${f}", which nothing sets`)))
  const q = [T.first]; while (q.length) { const id = q.pop(); if (seen.has(id) || !N[id]) continue; seen.add(id); q.push(...edges[id]) } Object.keys(N).filter(id => !seen.has(id)).forEach(id => bad.push(`${at(id)}: can never be reached`))
  const routes = id => N[id].end ? 1 : edges[id].reduce((s, e) => s + routes(e), 0), ends = Object.values(N).filter(n => n.end).length
  for (const w in T.cast) { if (w === 'veer') continue; const f = new URL(`public/art/cast/${w}.webp`, root); if (!existsSync(f) || statSync(f).size < 5000) bad.push(`Portrait missing: ${w}`) }
  console.log(`${T.n}: ${Object.keys(N).length} scenes, ${Object.values(N).filter(n => n.d || n.m?.midD).length} decisions, ${Object.values(N).filter(n => n.film).length} films, ${ends} endings, ${routes(T.first)} routes`)
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1) }
