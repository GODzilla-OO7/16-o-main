// Real people come into a new career here: Indians into their states, everybody else into their country, and the IPL squads as they stood in December 2026.
import { INDIA, ABROAD } from './real.js'
import { NAT } from './abroad.js'
import { GROUP, make } from './people.js'
const ROLE = { o: 'opener', m: 'middle-order', k: 'wicket-keeper', a: 'all-rounder', p: 'pace-bowler', s: 'spin-bowler' }
export const NEED = { bat: 5, wk: 2, ar: 2, pace: 4, spin: 2 }, short = l => { const c = {}; l.forEach(p => c[GROUP[p.r]] = (c[GROUP[p.r]] || 0) + 1); return Object.keys(NEED).filter(g => (c[g] || 0) < NEED[g]) }
export function arrive(s, id) {
  const fr = Array.from({ length: 10 }, () => []), bought = [], bb = Array.from({ length: 8 }, () => []), sen = {}, os = [], names = new Set()
  const one = t => { const [n, r, y, b, w, l, st, f, t8, no] = t.split('|'), p = { id: id(s), n, r: ROLE[r], a: s.y - (+y < 30 ? 2000 : 1900) - y, b: +b, w: +w, l: +(l || 0), f: 0 }; names.add(n); if (no) p.no = no; if (f) { const [a, c] = f.split(':'); c ? bought.push([p.id, +a, c * 1e5]) : fr[+a].push(p.id) } if (t8) bb[+t8].push(p.id); return [p, st] }
  for (const t of INDIA.split(';')) { const [p, st] = one(t); (sen[st] ||= []).push(p) } ABROAD.forEach((L, i) => L.split(';').forEach(t => { const [p] = one(t); p.os = NAT[i][0]; os.push(p) })); return { fr, bought, bb, sen, os, names }
}
/** What a country can pick from for one kind of cricket. */
export const can = (p, f) => p.no !== 'x' && !(f && p.no?.split(' ').includes(f))
/** Who can be bought at the IPL auction. */
export const listed = p => p.os !== 'Pakistan' && p.a < 38
const ALL = new Set([INDIA, ...ABROAD].join(';').split(';').map(t => t.split('|')[0]))
export const real = n => ALL.has(n)
