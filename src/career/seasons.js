// The ten seasons as they are played: the story's own beats, in their own order, with the rest of the year woven between them.
import { SEASONS } from './script.js'
import s1 from './s/1.js'
const MORE = { 0: s1 }
const weave = (s, x) => { const old = SEASONS[s].beats, L = x.beats.map(b => typeof b !== 'number' ? b : { ...old[b], id: `o${b}`, o: b, ...(x.rd?.[b] != null ? { rd: x.rd[b] } : {}) }); return { ...SEASONS[s], ...x, beats: L } }
export const FULL = SEASONS.map((v, s) => MORE[s] ? weave(s, MORE[s]) : { ...v, beats: v.beats.map((b, i) => ({ ...b, id: `o${i}`, o: i })), bare: true })
/** The season a career is living. A season that was already under way before the longer ones arrived is finished as it began. */
export const seasonOf = (c, s = c.season) => c.plain === s ? { ...FULL[s], ...SEASONS[s], beats: PLAIN[s], bare: true, comp: null, aim: null } : FULL[s]
const PLAIN = SEASONS.map(v => v.beats.map((b, i) => ({ ...b, id: `o${i}`, o: i })))
export const beatsOf = (c, s = c.season) => seasonOf(c, s).beats
/** Bring any save up to date without moving the player: the same scene is next, wherever it now sits. */
export function upgrade(c) {
  if (!c) return c
  if (!c.at) { const began = c.beat > 0 || c.done || (c.log || []).some(l => l.s === c.season); if (began && !FULL[c.season].bare) c.plain = c.season; c.at = `o${c.beat}` }
  c.trust ??= 50; c.form ??= 50; c.energy ??= 80; c.heads ||= []; c.log = (c.log || []).map(l => typeof l.b === 'number' ? { ...l, b: `o${l.b}` } : l)
  const L = beatsOf(c), i = L.findIndex(b => b.id === c.at); c.beat = i >= 0 ? i : Math.min(c.beat, L.length - 1); c.at = L[c.beat].id; return c
}
