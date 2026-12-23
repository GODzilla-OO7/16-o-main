// Two strong, random sides for an instant match.
import { WHEEL_ENTRIES } from '../data/players.js'
import { battingOrder } from '../season/engine.js'
const pick = a => a[Math.floor(Math.random() * a.length)], uniq = a => [...new Map(a.map(p => [p.name, p])).values()]
export function exhibitionTeams(mine) {
  const pool = uniq(WHEEL_ENTRIES.flatMap(e => e.players).filter(p => p.overall >= 86).sort((a, b) => b.overall - a.overall)), xi = [], take = (f, n) => { for (let i = 0; i < n; i++) { const c = pool.filter(p => f(p) && !xi.includes(p)).slice(0, 26); if (c.length) xi.push(pick(c)) } }
  take(p => p.role === 'opener', 2); take(p => p.role === 'top-order', 2); take(p => p.role === 'wicket-keeper', 1); take(p => p.role === 'all-rounder' || p.role === 'middle-order', 2); take(p => p.role === 'pace-bowler', 3); take(p => p.role === 'spin-bowler', 1)
  const strong = WHEEL_ENTRIES.filter(e => e.players.length >= 11 && e.players.reduce((s, p) => s + p.overall, 0) / e.players.length > 78 && e.players.some(p => p.role === 'wicket-keeper')), o = pick(strong)
  return { key: Date.now(), match: { userXI: mine || battingOrder(xi), oppXI: battingOrder(o.players.slice(0, 11)), oppName: o.teamName, stage: o.season, ratingType: 'season' } }
}
