// Fails if any line of the story would play with nobody on screen. Run: node tools/story/check.mjs
import { existsSync, readFileSync, statSync } from 'node:fs'
import { SEASONS, CAST, TROPHY, HEARTBREAK, BANTER } from '../../src/career/script.js'
import { figure, SHOTS, FACES, shotOf } from '../../src/career/stage.js'
const root = new URL('../../', import.meta.url), bad = [], seen = new Set(); let lines = 0
const person = (w, at) => { if (!w) return bad.push(`${at}: nobody on screen`); if (w !== 'me' && !FACES.includes(w)) return bad.push(`${at}: "${w}" is not a character`); seen.add(w) }
const play = (L, at, film) => (L || []).forEach((l, i) => {
  lines++; const id = `${at}, line ${i + 1} (${l[1].slice(0, 40)}...)`; if (!CAST[l[0]]) bad.push(`${id}: unknown speaker "${l[0]}"`)
  for (const up of film ? [true, false] : [false]) { const f = figure(l, film, up); person(f.who, id); if (f.at === 'film' && l[0] !== 'n' && !SHOTS[shotOf(l, film)].includes(f.who)) bad.push(`${id}: speaker is off camera`) }
  if (film && shotOf(l, film) !== '+' && !SHOTS[shotOf(l, film)]) bad.push(`${id}: unknown camera "${l[4]}"`)
})
const choose = (d, at) => { person(d.who, at); d.o.forEach((o, i) => play([o.say || ['n', 'There is no taking it back.', 0, '', 'me']], `${at}, answer ${i + 1}`)) }
SEASONS.forEach((s, i) => s.beats.forEach((b, j) => {
  const at = `Season ${i + 1}, beat ${j + 1}`; if (b.s) play(b.s, at, b.film); if (b.d) choose(b.d, at); if (b.loss) play(b.lines, at)
  if (b.m) { for (const k of ['pre', 'mid', 'win', 'lose']) play(b.m[k], `${at} ${k}`); if (b.m.midD) choose(b.m.midD, `${at} mid`); if (!b.m.final && !b.m.half && !(b.m.win?.length && b.m.lose?.length)) bad.push(`${at}: no scene after the match`) }
}))
play(TROPHY, 'Trophy'); play(HEARTBREAK, 'Lost final'); for (const k in BANTER) BANTER[k].forEach(l => l[0] !== 'foe' && person(l[0], `Banter ${k}`))
for (const w of [...FACES, 'you']) { const f = new URL(`public/art/cast/${w}.webp`, root); if (!existsSync(f) || statSync(f).size < 5000) bad.push(`Portrait missing: ${w}`) }
if (/\.st-face[^{}]*\{[^}]*opacity:\s*(0|\.[0-4]\d*)\s*[;}]/.test(readFileSync(new URL('src/career/career.css', root), 'utf8'))) bad.push('career.css hides or fades a portrait')
if (bad.length) { console.error(bad.join('\n')); console.error(`\n${bad.length} problems in ${lines} lines`); process.exit(1) }
console.log(`${lines} lines, someone on screen in every one. Characters seen: ${[...seen].join(', ')}`)
