// The run: 16 matches, three rewinds, saved on the device. One rewind comes back each day.
import { exhibitionTeams } from '../match3d/exhibition.js'
import { WHEEL_ENTRIES } from '../data/players.js'
import { battingOrder, opponentXI } from '../season/engine.js'
import { CHAPTERS, PERKS, TITANS } from './data.js'
const KEY = 'story_v1', META = 'story_meta', day = () => new Date().toDateString()
const slim = p => ({ id: p.id, name: p.name, role: p.role, nationality: p.nationality, batting: p.batting, bowling: p.bowling, primeBatting: p.primeBatting, primeBowling: p.primeBowling, overall: p.overall })
export function loadRun() { try { const r = JSON.parse(localStorage.getItem(KEY)); if (!r?.xi?.length) return null; if (r.day !== day()) { r.day = day(); if (r.lives < 3) { r.lives++; r.gift = true } save(r) } return r } catch { return null } }
export function save(r) { if (r) r.at = Date.now(); try { r ? localStorage.setItem(KEY, JSON.stringify(r)) : localStorage.removeItem(KEY) } catch { /* private window */ } return r }
export const meta = () => { try { return { best: 0, wins: 0, runs: 0, ...JSON.parse(localStorage.getItem(META) || '{}') } } catch { return { best: 0, wins: 0, runs: 0 } } }
export function bank(p) { const m = { ...meta(), ...p }; try { localStorage.setItem(META, JSON.stringify(m)) } catch { /* fine */ } return m }
// A modest starter side with two stars: better players join as you win.
function starter() {
  const all = [...new Map(WHEEL_ENTRIES.flatMap(e => e.players).map(p => [p.name, p])).values()], pick = (f, lo, hi, n, out) => { const c = all.filter(p => f(p) && p.overall >= lo && p.overall <= hi && !out.some(o => o.name === p.name)); for (let i = 0; i < n && c.length; i++) out.push(c.splice(Math.floor(Math.random() * c.length), 1)[0]) }, o = []
  pick(p => p.role === 'opener' || p.role === 'top-order', 91, 99, 1, o); pick(p => p.role.includes('bowler'), 90, 99, 1, o); pick(p => p.role === 'wicket-keeper', 80, 87, 1, o); pick(p => p.role === 'opener', 79, 85, 1, o); pick(p => ['top-order', 'middle-order'].includes(p.role), 79, 85, 2, o); pick(p => p.role === 'all-rounder', 79, 86, 2, o); pick(p => p.role === 'pace-bowler', 80, 86, 2, o); pick(p => p.role === 'spin-bowler', 80, 86, 1, o); return battingOrder(o).map(slim)
}
export const newRun = xi => save({ xi: (xi ? battingOrder(xi).slice(0, 11) : starter()).map(slim), ch: 0, lives: 3, perks: [], stars: [], day: day(), seen: -1, fails: 0 })
export function rival() { const t = exhibitionTeams().match.userXI.map(slim); t[2] = { id: 'rex', name: 'Rex Malik', role: 'all-rounder', nationality: 'Titans', batting: 95, bowling: 93, overall: 96 }; return battingOrder(t) }
export const oppFor = c => c.opp === TITANS ? rival() : opponentXI(c.opp).xi
/** Three rewards: two power cards and one legend who would strengthen the side. */
export function rewards(r) {
  const p = PERKS.filter(x => !r.perks.includes(x.id)).sort(() => Math.random() - .5).slice(0, 2).map(x => ({ type: 'perk', ...x })), names = new Set(r.xi.map(x => x.name)), pool = [...new Map(WHEEL_ENTRIES.flatMap(e => e.players).filter(x => x.overall >= 88 + Math.min(5, r.ch / 3) && !names.has(x.name)).map(x => [x.name, x])).values()].sort(() => Math.random() - .5)
  const grp = x => x.role.includes('bowler') ? 'b' : x.role === 'wicket-keeper' ? 'k' : x.role === 'all-rounder' ? 'a' : 't'
  for (const s of pool) { const w = r.xi.filter(x => grp(x) === grp(s) && x.overall < s.overall - 2).sort((a, b) => a.overall - b.overall)[0]; if (w) { p.push({ type: 'sign', id: s.id, n: s.name, d: `Joins for ${w.name}`, rating: s.overall, from: w.overall, player: slim(s), out: w.id, c: '#ff8a1f' }); break } }
  while (p.length < 3) p.push({ type: 'coins', id: 'c' + p.length, n: 'Sponsor money', d: '400 coins', c: '#ffd23f' }); return p
}
export { CHAPTERS }
