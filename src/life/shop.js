// Coins and what they buy. Coins only come from playing. Every item says which number it raises, and by how much.
import { STATS, SN, overall, exact, clamp, stat, shown } from './people.js'
/** The numbers on screen, as they are right now. */
export const snap = h => ({ bat: shown(stat(h, 'bat')), bowl: shown(stat(h, 'bowl')), field: shown(stat(h, 'field')), ov: exact(h), coins: h.coins })
/** Raise one of your three numbers by v points, as you see them on screen. */
export function raise(h, k, v, cap = 97) { const L = STATS[k], before = shown(stat(h, k)), on = L.length > 1 && L.includes(h.plan?.k); for (const s of L) h.sk[s] = clamp(h.sk[s] + v / .7 * (on ? s === h.plan.k ? 1.5 : .75 : 1), 5, cap); return shown(stat(h, k)) - before }
const G = (id, k, name, t) => t.map(([n, up, c, d], i) => ({ id: id + i, line: id, tier: i, k, n, up, c, d: d || '' }))
// Things you own for good. One of each line after the other: you can't buy the third bat before the second.
export const GEAR = [
  ...G('bat', 'bat', 'Bat', [['English willow bat', 1, 900], ['Grade 1 bat', 1, 6000], ['Bat made for you', 2, 25000], ['A pair of match bats', 2, 80000]]),
  ...G('pads', 'bat', 'Pads', [['Light pads and gloves', 1, 700], ['Made-to-measure pads', 1, 9000]]),
  ...G('spikes', 'bowl', 'Bowling shoes', [['Bowling spikes', 1, 900], ['Shoes made for your action', 1, 6000], ['A run-up measured by an expert', 2, 25000], ['Three pairs a season', 2, 80000]]),
  ...G('balls', 'bowl', 'Practice balls', [['A box of match balls', 1, 700], ['Ball speed and spin reader', 1, 9000]]),
  ...G('shoes', 'field', 'Fielding shoes', [['Rubber-soled shoes', 1, 400], ['Reaction wall', 2, 4000], ['Speed coach', 3, 25000]]),
]
// Once a year each. The price goes up with the cricket you play.
export const CAMPS = [{ id: 'cbat', k: 'bat', n: 'Batting camp', up: 1, c: 1500, d: 'Ten days. Once a year.' }, { id: 'cbowl', k: 'bowl', n: 'Bowling camp', up: 1, c: 1500, d: 'Ten days. Once a year.' }, { id: 'cfield', k: 'field', n: 'Catching drills', up: 1, c: 400, d: 'A week. Once a year.' }]
// Help for a year.
export const HELP = [{ id: 'hbat', k: 'bat', n: 'Batting coach', c: 1500, d: 'Runs teach you half as much again, for a year.' }, { id: 'hbowl', k: 'bowl', n: 'Bowling coach', c: 1500, d: 'Wickets teach you half as much again, for a year.' }, { id: 'gym', n: 'Gym for a year', c: 800, d: 'You tire a third slower.' }, { id: 'physio', n: 'Session with a physio', c: 300, d: 'Takes most of your tiredness away today.', many: 1 }]
const MUL = { 1: 1, 2: 1, 3: 1.2, 4: 1.5, 5: 1.5, 7: 2.5, 9: 4, 10: 5 }, top = h => Math.max(1, ...Object.keys(h.rec).map(Number))
export const price = (h, x) => x.line ? x.c : Math.round(x.c * MUL[top(h)] * 1.5 ** (x.up ? h.own.filter(o => o.startsWith(x.id + ':')).length : 0) / 50) * 50
export const has = (s, x) => x.line ? s.h.own.includes(x.id) : x.many ? false : s.h.own.includes(x.id + ':' + s.y)
/** What is on the shelf today: the next item of each line, camps and help you have not used this year. */
export function shelf(s) {
  const h = s.h, bat = !['pace-bowler', 'spin-bowler'].includes(h.r), bowl = ['pace-bowler', 'spin-bowler', 'all-rounder'].includes(h.r), first = k => k === 'field' ? 1 : k === 'bat' ? bat ? 0 : 2 : k === 'bowl' ? bowl ? 0 : 2 : 1
  const gear = Object.values(Object.groupBy(GEAR.filter(x => !has(s, x)), x => x.line)).map(l => l[0]), L = [...gear, ...CAMPS, ...HELP].map(x => ({ ...x, price: price(h, x), done: has(s, x) })); return L.sort((a, b) => first(a.k) - first(b.k) || a.price - b.price)
}
export function buy(s, id) {
  const h = s.h, x = shelf(s).find(i => i.id === id); if (!x || x.done || h.coins < x.price) return null; const o = overall(h); h.coins -= x.price; if (!x.many) h.own.push(x.line ? x.id : x.id + ':' + s.y); if (x.up) raise(h, x.k, x.up); if (x.id === 'physio') h.fat = Math.max(0, h.fat - 45)
  return { n: x.n, up: x.up, k: x.k, from: o, to: overall(h) }
}
export const helped = (s, k) => s.h.own.includes('h' + k + ':' + s.y), gym = s => s.h.own.includes('gym:' + s.y)
const FEE = { 1: 60, 2: 90, 3: 130, 4: 220, 5: 220, 7: 350, 9: 700, 10: 1000 }
/** Coins for one match, line by line. */
export function earn(lv, x, won, played) { const m = { 1: 1, 2: 1.2, 3: 1.5, 4: 2, 5: 2, 7: 2.5, 9: 4, 10: 5 }[lv], L = [[played ? 'Match fee' : 'In the squad', played ? FEE[lv] : FEE[lv] / 2]]; if (x?.r) L.push([`${x.r} run${x.r > 1 ? 's' : ''}`, Math.round(x.r * 1.5 * m)]); if (x?.w) L.push([`${x.w} wicket${x.w > 1 ? 's' : ''}`, Math.round(x.w * 25 * m)]); if (x?.ct) L.push([`${x.ct} catch${x.ct > 1 ? 'es' : ''}`, Math.round(x.ct * 15 * m)]); if (won && played) L.push(['Win', Math.round(30 * m)]); return L }
/** One-time milestones. Each gives points you can see, and coins. */
const sum = (h, k, l = 0) => Object.entries(h.rec).filter(([v]) => +v >= l).reduce((a, [, f]) => a + Object.values(f).reduce((b, q) => b + (q[k] || 0), 0), 0), best = (h, k) => Math.max(0, ...Object.values(h.rec).flatMap(f => Object.values(f).map(q => k === 'w' ? q.bb[0] : q[k])))
export const MILES = [
  ...[[50, 'First fifty', 300], [100, 'First hundred', 800], [150, 'A score of 150', 1500], [200, 'A double hundred', 4000]].map(([n, t, c]) => ({ id: 'hs' + n, k: 'bat', n: t, up: 1, c, now: h => best(h, 'h'), of: n })),
  ...[[1000, 600], [3000, 1500], [7000, 4000], [12000, 9000], [20000, 20000]].map(([n, c]) => ({ id: 'r' + n, k: 'bat', n: `${n.toLocaleString('en-IN')} career runs`, up: 1, c, now: h => sum(h, 'r'), of: n })),
  ...[[3, 'Three wickets in an innings', 300], [5, 'First five wickets', 800], [7, 'Seven in an innings', 2500]].map(([n, t, c]) => ({ id: 'bb' + n, k: 'bowl', n: t, up: 1, c, now: h => best(h, 'w'), of: n })),
  ...[[40, 600], [120, 1500], [300, 4000], [600, 9000], [1000, 20000]].map(([n, c]) => ({ id: 'w' + n, k: 'bowl', n: `${n} career wickets`, up: 1, c, now: h => sum(h, 'w'), of: n })),
  ...[[10, 250], [40, 800], [120, 2500], [300, 6000]].map(([n, c]) => ({ id: 'ct' + n, k: 'field', n: `${n} career catches`, up: 2, c, now: h => sum(h, 'ct'), of: n })),
]
/** Pay out what has just been reached. */
export function reach(s) { const h = s.h, out = []; for (const m of MILES) if (!h.done_.includes(m.id) && m.now(h) >= m.of) { h.done_.push(m.id); raise(h, m.k, m.up); h.coins += m.c; out.push(m) } return out }
/** The next milestones for the way you play, nearest first. */
export const ahead = h => { const seen = new Set(), bat = !['pace-bowler', 'spin-bowler'].includes(h.r), bowl = ['pace-bowler', 'spin-bowler', 'all-rounder'].includes(h.r); return MILES.filter(m => !h.done_.includes(m.id) && (m.k === 'field' || (m.k === 'bat' ? bat : bowl))).filter(m => { const f = m.id.replace(/\d+/, ''); return !seen.has(f) && seen.add(f) }).sort((a, b) => b.now(h) / b.of - a.now(h) / a.of) }
export { SN, overall, exact }
