// The List: saving, moving on, and what a match does to you.
import { ok, clamp } from '../../career/core.js'
import { setLook } from '../../match3d/looks.js'
import s1, { ELEVEN } from './s1.js'
export const SEASONS = [s1], TOTAL = 12, KEY = 'story_list_v1'
const get = () => { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } }
export const load = get, store = c => { try { localStorage.setItem(KEY, JSON.stringify(c)) } catch { /* private window: the story still plays */ } return c }, wipe = () => { try { localStorage.removeItem(KEY) } catch { /* fine */ } }
export const fresh = p => ({ id: `l${Date.now()}`, p, season: 0, at: SEASONS[0].beats[0].id, home: 55, coach: 40, kab: 40, form: 50, energy: 80, flags: [], perks: [], log: [], w: 0, l: 0, sel: 'in' })
export const beatOf = c => SEASONS[c.season].beats.find(b => b.id === c.at)
export const nextBeat = c => { const L = SEASONS[c.season].beats; let i = L.findIndex(b => b.id === c.at) + 1; while (L[i]?.when && !ok(L[i].when, c)) i++; return L[i] || null }
export const progress = c => { const L = SEASONS[c.season].beats; return c.done ? 1 : L.findIndex(b => b.id === c.at) / L.length }
export const apply = (c, fx = {}) => { const v = { ...c, flags: [...new Set([...c.flags, ...(fx.set || [])])] }; for (const k of ['home', 'coach', 'kab', 'form', 'energy']) if (fx[k]) v[k] = clamp(c[k] + fx[k]); return v }
/** Good form takes a run off, tired legs put one on. */
export const edge = c => (c.form >= 70 ? -1 : 0) + (c.energy <= 35 ? 1 : 0)
export const after = (c, m, o) => { const h = o?.hero || {}, good = o?.won || h.runs >= 12 || h.wkts; return { ...apply(c, { form: good ? 8 : -5, energy: -10, coach: good ? 4 : 0 }), last: o?.won ? 'won' : 'lost', w: c.w + (o?.won ? 1 : 0), l: c.l + (o?.won ? 0 : 1), log: [...c.log, { s: c.season, b: c.at, t: m.t, opp: m.opp, won: !!o?.won, h }] } }
export const deeds = c => SEASONS.slice(0, c.season + 1).flatMap((s, i) => s.deeds.filter(d => c.flags.includes(d[0])).map(d => ({ s: i + 1, t: d[1], so: d[2].filter(x => c.flags.includes(x[0])).map(x => x[1]) })))
/** What the schoolboard says so far. */
export const painted = c => { const L = SEASONS[c.season].beats, i = L.findIndex(b => b.id === c.at); return L.filter((b, k) => b.board?.add && (k < i || c.done)).flatMap(b => b.board.add).filter(a => ok(a[0], c)) }
// ── Children for the matches ──
const RIVALS = ['Tinku Behera', 'Salim Rangrez', 'Mohan Lakra', 'Vicky Naik', 'Raju Dalai', 'Stephen Minz', 'Guddu Rai', 'Aslam Bhatti', 'Pintu Mahato', 'Kishan Rout', 'Lucky Soren'], hair = ['short', 'fade', 'curly', 'side', 'wavy', 'buzz', 'spiky']
;[...ELEVEN.slice(1), ...RIVALS].forEach((n, i) => setLook(n, `${150 + i * 5 % 13}|slim|${4 + i * 3 % 6}|${['oval', 'round', 'square'][i % 3]}|avg|${hair[i % 7]}|black|none|${i % 5 ? 'R' : 'L'}|${i % 6 ? 'R' : 'L'}|${['medium', 'off', 'medium', 'leg'][i % 4]}|${i + 2}|`))
export const rowOf = p => [150, 'slim', p.skin, 'oval', 'small', p.hair, 'black', 'none', p.hand, p.hand, p.role === 'spin-bowler' ? 'off' : 'medium', 12, p.sex === 'w' ? 'w' : ''].join('|')
const ROLE = ['opener', 'opener', 'top-order', 'middle-order', 'wicket-keeper', 'all-rounder', 'all-rounder', 'spin-bowler', 'pace-bowler', 'pace-bowler', 'spin-bowler'], man = (name, k, t) => ({ id: t + k, name, role: ROLE[k], nationality: 'School', batting: 70 - k * 3, bowling: k > 4 ? 70 : 34, overall: 66 })
export function sides(c, m) {
  const mine = ELEVEN.slice(0, 11).map((n, k) => man(n, k, 'a')), hero = { id: 'hero', name: c.p.name, role: c.p.role, nationality: 'School', batting: 74, bowling: 74, overall: 74 }, K = man('Kabir Suri', 0, 'k'), foes = RIVALS.map((n, k) => man(n, k, 'b'))
  if (m.opp === 'Kabir\'s side') { foes[9] = { ...K, role: 'pace-bowler', bowling: 78 }; mine[3] = hero } else { mine[0] = K; mine[5] = hero }
  return { userXI: mine, oppXI: foes }
}
export const WHITES = { c1: '#f3f1e6', c2: '#1d5f8a', c3: '#e0a13a', ink: '#1d3f5a', pattern: 'plain', sponsor: 'MODEL', trousers: '#ece8da' }
export const FOES = { 'Kabir\'s side': { ...WHITES, c2: '#a5443a', ink: '#a5443a' }, 'St Paul\'s School': { c1: '#7d2230', c2: '#f0d27a', c3: '#fff', ink: '#f0d27a', pattern: 'plain', sponsor: 'ST PAUL', trousers: '#ece8da' }, 'Mission School': { c1: '#2f6b4a', c2: '#f3f1e6', c3: '#fff', ink: '#f3f1e6', pattern: 'plain', sponsor: 'MISSION', trousers: '#ece8da' }, 'Town High School': { c1: '#2b2f6b', c2: '#ffc22e', c3: '#fff', ink: '#ffc22e', pattern: 'plain', sponsor: 'TOWN', trousers: '#ece8da' } }
