// What this player has on the go, read from the device. Used by the home, play and you tabs.
import { CHAPTERS } from '../story/data.js'
const get = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
export function progress(savedSeason) {
  const out = []
  const r = get('story_v1')
  if (r?.xi?.length) {
    const over = r.ch >= 16, ch = CHAPTERS[Math.min(r.ch, 15)]
    out.push({ id: 'run', at: r.at || 0, plates: `${r.ch}-0`, title: over ? 'Sixteen from sixteen' : `Match ${r.ch + 1}: ${ch.t}`, sub: over ? 'You did it. Start again whenever you like.' : `Unbeaten run, against ${ch.opp}`, cta: over ? 'See your run' : `Play match ${r.ch + 1}`, name: 'Unbeaten run', fact: `${r.ch}-0` })
  }
  const c = get('career_v1')
  if (c?.p?.name) {
    const log = c.log || [], w = log.filter(l => l.won).length, at = get('career_saves')?.[c.id]?.at || 0
    out.push({ id: 'career', at, plates: `${w}-${log.length - w}`, title: c.p.name, sub: `Season ${c.season + 1} of 10${c.p.team ? `, ${c.p.team}` : ''}`, cta: 'Carry on your career', name: 'Career', fact: `Season ${c.season + 1}`, face: c.p.face_ })
  }
  if (savedSeason) out.push({ id: 'season', at: get('season_v1')?.updatedAt || 0, plates: `${savedSeason.w}-${savedSeason.l}`, title: savedSeason.next ? `Next up: ${savedSeason.next}` : `Your ${savedSeason.label}`, sub: `Your ${savedSeason.label}`, cta: 'Play the next match', name: savedSeason.label, fact: `${savedSeason.w}-${savedSeason.l}` })
  return out.sort((a, b) => b.at - a.at)
}
export const runBest = () => get('story_meta')?.best || 0
export const coins = () => get('m3-locker')?.coins || 0
