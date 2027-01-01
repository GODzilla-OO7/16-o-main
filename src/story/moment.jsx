// One match of a story, dressed for the game engine: the scene and the choice in the middle of
// it, what people say to you out there, who bats with you and what you wear. Used by both
// the stories and the player career, so a match means the same thing in each.
import { useState } from 'react'
import { BANTER, CAST } from '../career/script.js'
import { Cine, Choice } from '../career/scene.jsx'
import { beside, clamp, kitFor, live, say } from '../career/core.js'
/** What a choice does to you. */
export const apply = (v, fx = {}) => ({ heart: clamp(v.heart + (fx.heart || 0)), fame: clamp(v.fame + (fx.fame || 0)), honour: clamp(v.honour + (fx.honour || 0)), hard: fx.hard || 0, flags: [...new Set([...v.flags, ...(fx.set || [])])], perks: fx.perk ? [...new Set([...v.perks, fx.perk])] : v.perks, ...((fx.pts || fx.bat || fx.bowl) && { pts: (v.pts || 0) + (fx.pts || 0), sk: { ...v.sk, bat: (v.sk?.bat || 0) + (fx.bat || 0), bowl: (v.sk?.bowl || 0) + (fx.bowl || 0) } }) })
const harder = (m, n) => (m.kind === 'chase' ? 1 : m.kind === 'defend' ? -1 : 0) * (n || 0)
function Mid({ m, c, x, onDone }) { const [d, setD] = useState(!m.mid); return d ? m.midD ? <Choice d={m.midD} c={c} onPick={q => onDone(q)} /> : null : <Cine lines={m.mid} c={c} x={x} bg="stadium" live onDone={() => m.midD ? setD(true) : onDone()} /> }
/** @param midC a ref that holds what the choice in the middle of the match changed, until the match ends */
export function storyFor(m, c, { home, midC }) {
  const L = live.get(c), season = c.season; if (L?.mid) midC.current = L.mid
  const story = { ...m, need: m.need + harder(m, c.hard), no: Math.min(16, 1 + Math.round(season * 1.5)), lives: 3, tale: c.tale, home, resume: L?.data, save: data => live.set(c, data, midC.current), first: season === 0 && !c.taught, firstBowl: false, perks: c.perks, hero: c.p.name, partner: beside(m, c).find(q => q.id === 'dev')?.name,
    kit: m.village ? { c1: '#f2efe6', c2: '#8a6a3a', c3: '#fff', ink: '#2a2c34', pattern: 'plain', sponsor: 'DEPOT' } : m.side ? kitFor(m.side) : m.nat ? kitFor(c.p.nation) : season >= 8 && !c.tale ? { c1: '#131716', c2: '#ffd23f', c3: '#fff', ink: '#ffd23f', pattern: 'slash', sponsor: 'N1GHT' } : kitFor(c.p.team) }
  if (m.mid || m.midD) story.mid = (go, st = {}) => <Mid m={m} c={{ ...c, flags: st.out ? [...c.flags, 'wasout'] : c.flags }} x={{ made: st.runs ?? 0 }} onDone={q => { if (q) { midC.current = { ...apply(c, q.fx), picks: [...(c.picks || []), { s: season, l: q.l, ...(c.tale && { q: say(m.midD.q, c), l: say(q.l, c) }) }] }; story.need += harder(m, q.fx?.hard) } go() }} />
  const here = beside(m, c).map(q => q.id), used = new Set(), fits = t => !t || (t === 'village' ? m.village : t[0] === 's' ? (t.endsWith('+') ? season + 1 >= parseInt(t.slice(1)) : season + 1 === +t.slice(1)) : here.includes(t))
  story.banter = (ev, foe, ctx = {}) => { const B = ((c.talk || BANTER)[ev] || []).filter(l => fits(l[2]) && (l[0] !== 'dev' || ctx.dev) && (!ctx.out || c.tale || ['foe', 'zara', 'kane', 'dada'].includes(l[0])) && !used.has(l[1]) && !(m.village && l[0] === 'zara')); if (!B.length) return null; const l = B[Math.floor(Math.random() * B.length)]; used.add(l[1]); return { name: l[0] === 'foe' ? foe : say(CAST[l[0]][0], c), img: l[0] === 'foe' ? null : `/art/cast/${l[0]}.webp`, text: say(l[1], c, { BRO: c.p.sex === 'w' ? 'SISTER' : 'BROTHER' }) } }
  return story
}
