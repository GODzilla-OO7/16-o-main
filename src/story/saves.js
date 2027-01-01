// Saved stories. Each game you start has its own save, written after every scene, match and ball,
// so leaving is always safe and you always come back to the same place.
const SEASONS = 10   // kept here so the main menu does not have to load the whole story
const KEY = 'story_saves', get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }
const IDS = ['blood', 'twin', 'ball']
/** Stories begun before there were ten seasons keep their player and choices, and carry on from the same scene. */
function old(all) {
  let n = 0; for (const t of IDS) { const r = get(`tale_${t}`); if (!r) continue; put(`tale_${t}`, null); put(`tale_${t}_live`, null); n++
    if (r.node && !r.node.startsWith('end_')) all[`tale_${t}`] = { ...r, id: `tale_${t}`, tale: t, season: Math.min(SEASONS - 1, r.season || 0), lv: null, moved: 1, part: 's', played: false, pts: 0, sk: {}, log: [], past: [], seen: [], picks: (r.picks || []).map(({ q, l }) => ({ q, l })), at: Date.now() } }
  if (n) put(KEY, all); return all
}
const all = () => old(get(KEY, {}))
export const saves = () => Object.values(all()).sort((a, b) => b.at - a.at)
export const loadSave = id => all()[id] || null
export const writeSave = r => { const v = { ...r, at: Date.now() }; return { v, ok: put(KEY, { ...all(), [r.id]: v }) } }
export const dropSave = id => { const a = all(); delete a[id]; put(KEY, a); put(`${id}_live`, null) }
/** One game to open straight away, asked for by the main menu. */
let want = null
export const openNext = id => { want = id }, takeNext = () => { const id = want; setTimeout(() => { want = null }); return id }
export const NAMES = { blood: 'Blood and Leather', twin: 'The Other Twin', ball: 'One Short Ball' }
export const where = r => r.over ? `Finished: ${r.over}` : `Season ${r.season + 1} of ${SEASONS}${r.camp && r.camp.stage !== 'done' ? r.camp.stage === 'league' ? `, match ${r.camp.i + 1}` : r.camp.stage === 'semi' ? ', semi-final' : ', final' : ''}`
export const when = t => { const d = new Date(t), n = new Date(), h = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return d.toDateString() === n.toDateString() ? `today, ${h}` : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${h}` }
