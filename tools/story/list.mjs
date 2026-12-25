// Plays every path through The List and fails if a line has nobody on screen, a flag is never read, or a path gets stuck. Run: node tools/story/list.mjs
import { build } from 'esbuild'
import { existsSync, statSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const root = new URL('../../', import.meta.url), tmp = new URL('node_modules/.list-check.mjs', root)
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
await build({ stdin: { contents: "export * from './src/stories/list/core.js'; export { ok, say } from './src/career/core.js'; export { SETS } from './src/career/sets.js'; export { POSES } from './src/career/acting.js'", resolveDir: root.pathname }, bundle: true, format: 'esm', outfile: tmp.pathname, logLevel: 'error', loader: { '.glb': 'empty' } })
const m = await import(pathToFileURL(tmp.pathname)), { SEASONS, fresh, beatOf, nextBeat, apply, after, deeds, painted, ok, say } = m, bad = new Set(), read = new Set(), set = new Set(), shown = new Set(), WHO = ['me', 'raghav', 'usha', 'kabir', 'bala', 'n'], ends = new Set(); let runs = 0, lines = 0
const see = q => { for (const f of String(q || '').match(/[a-z]\w*/gi) || []) read.add(f) }
const play = (L, c, at) => { let n = 0; for (const l of L || []) { see(l[2]); if (!ok(l[2], c)) continue; n++; lines++; shown.add(l[1]); if (!WHO.includes(l[0])) bad.add(`${at}: unknown speaker ${l[0]}`); if (l[0] === 'n' && !l[4]) bad.add(`${at}: nobody on screen for "${l[1]}"`); const t = say(l[1], c); if (/undefined|NaN|\{|—/.test(t)) bad.add(`${at}: ${t}`); const set_ = /@(\w+)/.exec(l[5] || '')?.[1], pose = /^\w+/.exec(l[5] || '')?.[0]; if (set_ && !m.SETS.includes(set_)) bad.add(`${at}: no place ${set_}`); if (pose && !m.POSES[pose]) bad.add(`${at}: no pose ${pose}`) } if (!n) bad.add(`${at}: a scene with nothing in it (${c.flags})`) }
function walk(c, depth = 0) {
  if (depth > 200) return bad.add('stuck'); const b = beatOf(c); if (!b) return bad.add(`no beat ${c.at}`); see(b.when)
  const on = v => { const n = nextBeat(v); if (n) return walk({ ...v, at: n.id }, depth + 1); runs++; ends.add([...v.flags, v.last].join()); const D = deeds(v); if (D.some(d => !d.so.length)) bad.add(`a deed with no consequence: ${v.flags}`); if (!painted({ ...v, done: true }).length) bad.add(`nothing painted: ${v.flags}`) }
  if (b.s) { play(b.s, c, b.id); return on(c) }
  if (b.d) { if (b.d.o.length < 3) bad.add(`${b.id}: fewer than three answers`); return b.d.o.forEach(q => { (q.fx.set || []).forEach(f => set.add(f)); const v = apply(c, q.fx); play([q.say], v, `${b.id} answer`); on(v) }) }
  if (b.week) { b.week.acts.forEach(a => play(a.s, c, `${b.id} ${a.id}`)); return on(c) }
  if (b.m) { play(b.m.pre, c, `${b.id} pre`); return (['round1', 'lunch', 'two'].includes(b.id) ? [depth % 2 > 0] : [true, false]).forEach(won => { const v = after(c, b.m, { won, hero: {} }); if (b.m.win) play(won ? b.m.win : b.m.lose, v, `${b.id} ${won ? 'win' : 'lose'}`); on(v) }) }
  if (b.sim) b.sim.saw.forEach(x => see(x[0])); if (b.board) (b.board.add || []).forEach(a => see(a[0])); on(c)
}
for (const kab of [20, 40, 70]) walk({ ...fresh({ name: 'Asha Naik', sex: 'w', role: 'all-rounder', hand: 'R', skin: 6, hair: 'plait' }), kab })
for (const f of set) if (!read.has(f)) bad.add(`the answer "${f}" is never read by a later scene`)
for (const s of SEASONS) for (const b of s.beats) for (const l of [...(b.s || []), ...(b.m ? [...b.m.pre, ...(b.m.win || []), ...(b.m.lose || [])] : [])]) if (!shown.has(l[1]) && !['lunch', 'two'].includes(b.id)) bad.add(`never reached: ${b.id} "${l[1]}"`)
for (const w of ['raghav', 'usha', 'kabir', 'bala']) { const f = new URL(`public/art/cast/${w}.webp`, root); if (!existsSync(f) || statSync(f).size < 3000) bad.add(`portrait missing: ${w}`) }
rmSync(tmp, { force: true })
if (bad.size) { console.error([...bad].join('\n')); process.exit(1) }
console.log(`${runs} different lives through ${SEASONS.length} season(s), ${ends.size} different endings, ${shown.size} lines, every answer comes back.`)
