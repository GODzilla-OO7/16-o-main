// People: how they are made, how good they are in each kind of cricket, and how an eleven is chosen.
import { STATES, NAMES, TAKEN, CLUBW, IPL } from './places.js'
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const mix = seed => { let x = seed | 0; return () => { x = x + 0x6D2B79F5 | 0; let t = Math.imul(x ^ x >>> 15, 1 | x); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
export const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h | 0 }
export const R = s => { s.rs = s.rs + 0x6D2B79F5 | 0; let t = Math.imul(s.rs ^ s.rs >>> 15, 1 | s.rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export const gauss = r => (r() + r() + r() - 1.5) * 1.15
export const pick = (r, a) => a[Math.floor(r() * a.length)]
export const ROLES = { opener: 'Opening batter', 'middle-order': 'Middle-order batter', 'wicket-keeper': 'Wicketkeeper', 'all-rounder': 'All-rounder', 'pace-bowler': 'Fast bowler', 'spin-bowler': 'Spinner' }
/** Selectors think in five groups. */
export const GROUP = { opener: 'bat', 'middle-order': 'bat', 'wicket-keeper': 'wk', 'all-rounder': 'ar', 'pace-bowler': 'pace', 'spin-bowler': 'spin' }
export const GN = { bat: ['batter', 'batters'], wk: ['keeper', 'keepers'], ar: ['all-rounder', 'all-rounders'], pace: ['fast bowler', 'fast bowlers'], spin: ['spinner', 'spinners'] }
export const XI = { bat: 4, wk: 1, ar: 2, pace: 2, spin: 2 }, SQ = { bat: 5, wk: 2, ar: 3, pace: 3, spin: 3 }
const SHAPE = ['opener', 'opener', 'middle-order', 'middle-order', 'wicket-keeper', 'all-rounder', 'all-rounder', 'pace-bowler', 'pace-bowler', 'spin-bowler', 'spin-bowler', 'middle-order', 'pace-bowler', 'all-rounder', 'spin-bowler', 'wicket-keeper', 'opener', 'pace-bowler', 'middle-order', 'spin-bowler', 'all-rounder', 'middle-order']
export const shape = i => SHAPE[i % SHAPE.length]
export function nameOf(r, key, used) { const [f, l] = NAMES[key] || NAMES.hindi; let n; for (let i = 0; i < 40; i++) { n = `${pick(r, f)} ${pick(r, l)}`; if (!TAKEN.has(n) && !used?.has(n) && (i > 25 || !used?.has('~' + n.split(' ').at(-1)))) break } used?.add(n); used?.add('~' + n.split(' ').at(-1)); return n }
/** q is the standard of the side: a good player for it is a few points above, the last man in a few below. */
export function make(r, { id, names, q, role, age, used }) {
  const e = q + gauss(r) * 6, o = { id, n: nameOf(r, names, used), r: role, a: age, b: 10, w: 8, l: Math.round(gauss(r) * 5), f: 0 }
  if (role === 'pace-bowler') { o.w = e; o.b = e - 30 + r() * 10 } else if (role === 'spin-bowler') { o.w = e; o.b = e - 26 + r() * 12 } else if (role === 'all-rounder') { o.b = e - 5 + gauss(r) * 3; o.w = e - 5 + gauss(r) * 3 } else if (role === 'wicket-keeper') { o.b = e - 2; o.w = 5 } else { o.b = e; o.w = 6 + r() * 14 }
  o.b = Math.round(clamp(o.b, 6, 96)); o.w = Math.round(clamp(o.w, 3, 96)); return o
}
// ── You ──
export const SKILL = { def: ['Defence', 'Staying in. Worth most in long matches.'], str: ['Strokes', 'Placing the ball. Worth something everywhere.'], pow: ['Power', 'Clearing the rope. Worth most in T20.'], ctl: ['Control', 'Hitting the same spot. Worth most in long matches.'], bite: ['Bite', 'Speed or turn off the pitch.'], tricks: ['Variations', 'Slower balls, the one that goes the other way. Worth most in T20.'], fit: ['Fitness', 'You tire later and get hurt less.'], fld: ['Fielding', 'Captains notice who saves runs.'] }
const BW = { fc: [.5, .38, .12], od: [.3, .45, .25], od40: [.3, .45, .25], t20: [.14, .38, .48] }, WW = { fc: [.46, .42, .12], od: [.42, .32, .26], od40: [.42, .32, .26], t20: [.3, .27, .43] }
const w3 = (k, a, b, c) => k[0] * a + k[1] * b + k[2] * c
export const heroB = (h, f) => w3(BW[f], h.sk.def, h.sk.str, h.sk.pow), heroW = (h, f) => w3(WW[f], h.sk.ctl, h.sk.bite, h.sk.tricks)
// The three numbers you see, and the overall they make. What is on screen runs from 30 to 99, so it lines up with the ratings in the rest of the game.
export const shown = v => 30 + .7 * v, raw = v => (v - 30) / .7
export const STATS = { bat: ['def', 'str', 'pow'], bowl: ['ctl', 'bite', 'tricks'], field: ['fld'] }, SN = { bat: 'Batting', bowl: 'Bowling', field: 'Fielding' }
export const stat = (h, k) => STATS[k].reduce((a, s) => a + h.sk[s], 0) / STATS[k].length
export const PART = { opener: [.74, .08, .18, 1.6], 'middle-order': [.74, .08, .18, 1.6], 'wicket-keeper': [.6, .04, .36, .8], 'all-rounder': [.42, .42, .16, 3], 'pace-bowler': [.08, .74, .18, 1.6], 'spin-bowler': [.08, .74, .18, 1.6] }
const whole = h => { const p = PART[h.r]; return stat(h, 'bat') * p[0] + stat(h, 'bowl') * p[1] + stat(h, 'field') * p[2] + p[3] }
export const overall = h => Math.floor(shown(whole(h)) + 1e-6), exact = h => shown(whole(h))
const main = (r, b, w) => r === 'pace-bowler' || r === 'spin-bowler' ? w + Math.max(0, b - 40) * .06 : r === 'all-rounder' ? Math.max((b + w) / 2 + 5, Math.max(b, w) - 4) : b
/** How good you are for one kind of cricket: your overall, a little more or less for the way you play. */
export const heroMain = (h, f = 'od') => whole(h) + (h.r === 'all-rounder' ? (heroB(h, f) - stat(h, 'bat') + heroW(h, f) - stat(h, 'bowl')) / 2 : ['pace-bowler', 'spin-bowler'].includes(h.r) ? heroW(h, f) - stat(h, 'bowl') : heroB(h, f) - stat(h, 'bat'))
export const bat = (p, f) => p.id === 'hero' ? heroB(p, f) : p.b + (f === 't20' ? p.l : f === 'fc' ? -p.l : 0) * (p.b > p.w ? 1 : .4)
export const bowl = (p, f) => p.id === 'hero' ? heroW(p, f) : p.w + (f === 't20' ? p.l : f === 'fc' ? -p.l : 0) * (p.w >= p.b ? 1 : .4)
export const good = (p, f) => p.id === 'hero' ? heroMain(p, f) : main(p.r, bat(p, f), bowl(p, f))
/** How a captain or a selector sees somebody: how good he is, and how it has been going. */
export const look = (p, f) => good(p, f) + (p.f || 0) * 1.1 + (p.id === 'hero' ? p.cred || 0 : 0) + (p.inc || 0)
export const rank = (list, f) => [...list].sort((a, b) => look(b, f) - look(a, f))
/** The best eleven, or the best squad, from a list. Always a keeper, always enough bowling. */
export function choose(list, f, Q = XI) {
  const out = [], left = rank(list, f), n = Object.values(Q).reduce((a, b) => a + b, 0); for (const g of Object.keys(Q)) { let k = Q[g]; for (let i = 0; i < left.length && k; i++) if (GROUP[left[i].r] === g) { out.push(left[i]); left.splice(i--, 1); k-- } }
  while (out.length < n && left.length) { const isW = p => ['ar', 'pace', 'spin'].includes(GROUP[p.r]), i = out.filter(isW).length < 5 && left.some(isW) ? left.findIndex(isW) : left.findIndex(p => GROUP[p.r] !== 'wk'); out.push(...left.splice(Math.max(0, i), 1)) }
  return out
}
const W = { opener: 0, 'middle-order': 1, 'wicket-keeper': 1.6, 'all-rounder': 2, 'spin-bowler': 3, 'pace-bowler': 3 }
export const order = (xi, f) => [...xi].sort((a, b) => (W[a.r] - (a.up || 0)) * 14 - bat(a, f) * .5 - ((W[b.r] - (b.up || 0)) * 14 - bat(b, f) * .5))
export const side = (k, n, xi, f, kick = 0, set) => ({ k, n, xi: (set ? xi : order(xi, f)).map(p => ({ id: p.id, n: p.n, r: p.r, b: Math.round(clamp(bat(p, f) + (p.f || 0) * .7 + kick, 4, 97)), w: Math.round(clamp(bowl(p, f) + (p.f || 0) * .5 + kick, 2, 97)), ...(p.id === 'hero' ? { fd: p.sk.fld } : {}) })) })
/** Where you stand for a place: who is ahead of you in your group, and how many places there are. */
export function queue(list, h, f, Q = XI) { const g = GROUP[h.r], L = rank(list.filter(p => GROUP[p.r] === g), f), at = L.findIndex(p => p.id === h.id); return { g, of: Q[g], at: at + 1, L, ahead: L.slice(0, at), in: at >= 0 && at < Q[g] } }
const AREA = ['Civil Lines', 'Railway Colony', 'Model Town', 'Station Road', 'Lake View', 'Old Market', 'Riverside', 'Rose Garden', 'College Road', 'Clock Tower', 'Temple Street', 'Fort Road']
export const clubNames = (r, st, di) => { const d = STATES[st].d[di], W2 = [...CLUBW], A = [...AREA], cut = l => l.splice(Math.floor(r() * l.length), 1)[0]; return Array.from({ length: 8 }, (_, i) => `${i < 3 ? d : cut(A)} ${cut(W2)}`) }
export const frName = i => IPL[i].n
