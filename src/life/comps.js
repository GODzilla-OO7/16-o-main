// Competitions: who is in them, when they play, how a table works, and how a season of Indian cricket is laid out.
import { STATES, HOMES, IPL, namesIn } from './places.js'
import * as S from './sim.js'
import { R, mix, hash, make, shape, choose, side, clamp, look, gauss, GROUP, rank } from './people.js'
import { NAT, natSide, BBL } from './abroad.js'
import { can } from './folk.js'
export const look_ = look
/** Days since 1 June of the season's first year. */
export const md = (y, m, d) => Math.round((Date.UTC(m < 6 ? y + 1 : y, m - 1, d) - Date.UTC(y, 5, 1)) / 864e5)
/** A date some days earlier, as month and day. */
export const back = ([m, d], n) => { const t = new Date(Date.UTC(2027, m - 1, d) - n * 864e5); return [t.getUTCMonth() + 1, t.getUTCDate()] }
export const dateOf = (s, d) => new Date(Date.UTC(s.y, 5, 1) + d * 864e5)
export const wday = (s, d) => dateOf(s, d).getUTCDay()
export const fmtD = (s, d, o = { weekday: 'short', day: 'numeric', month: 'long' }) => dateOf(s, d).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' })
const every = (a, n, step) => Array.from({ length: n }, (_, i) => [a[0], a[1] + i * step])
// lv: how high the cricket is. Higher cricket always comes first when two things clash.
export const COMP = {
  club: { n: 'District League', s: 'Club', f: 'od40', days: 1, lv: 1, tm: 'c', pts: 2, pitch: 1.1 },
  shield: { n: 'Winter Shield', s: 'Club', f: 'od40', days: 1, lv: 1, tm: 'c', pts: 2, pitch: .6 },
  summer: { n: 'Summer Cup', s: 'Club', f: 't20', days: 1, lv: 1, tm: 'c', pts: 2 },
  dist: { n: 'Inter-District Trophy', s: 'District', f: 'od', days: 1, lv: 2, tm: 'd', pts: 4, on: [[8, 24], [8, 27], [8, 30]], ko: [['Final', 9, 4]], pitch: .5 },
  league: { n: 'T20 League', s: 'T20 league', f: 't20', days: 1, lv: 4, tm: 't', pts: 2, on: [[7, 30], [8, 2], [8, 5], [8, 8], [8, 11]], ko: [['Final', 8, 15]] },
  mankad: { n: 'Vinoo Mankad Trophy', s: 'Under-19 one-day', f: 'od', days: 1, lv: 3, tm: 'j', pts: 4, on: every([10, 8], 7, 2), ko: [['Quarter-final', 10, 23], ['Semi-final', 10, 25], ['Final', 10, 27]] },
  cooch: { n: 'Cooch Behar Trophy', s: 'Under-19 long matches', f: 'fc', days: 4, lv: 3, tm: 'j', on: [[11, 26], [12, 3], [12, 10], [12, 17], [12, 24], [12, 31], [1, 7]], ko: [['Quarter-final', 1, 14], ['Semi-final', 1, 20], ['Final', 1, 26]] },
  ck: { n: 'CK Nayudu Trophy', s: 'Under-23 long matches', f: 'fc', days: 4, lv: 5, tm: 'k', on: [[10, 16], [10, 23], [10, 30], [11, 6], [1, 23], [1, 30], [2, 6]], ko: [['Quarter-final', 2, 14], ['Semi-final', 2, 21], ['Final', 2, 28]] },
  ranji: { n: 'Ranji Trophy', s: 'Ranji Trophy', f: 'fc', days: 4, lv: 7, tm: 's', on: [[10, 11], [10, 18], [10, 25], [11, 1], [1, 17], [1, 24], [1, 31]], ko: [['Quarter-final', 2, 9], ['Semi-final', 2, 17], ['Final', 2, 26]], koDays: 5 },
  smat: { n: 'Syed Mushtaq Ali Trophy', s: 'State T20', f: 't20', days: 1, lv: 7, tm: 's', pts: 4, on: every([11, 14], 7, 2), ko: [['Quarter-final', 12, 1], ['Semi-final', 12, 4], ['Final', 12, 6]] },
  vht: { n: 'Vijay Hazare Trophy', s: 'State one-day', f: 'od', days: 1, lv: 7, tm: 's', pts: 4, on: [[12, 14], [12, 18], [12, 20], [12, 23], [12, 26], [12, 28], [12, 31]], ko: [['Quarter-final', 1, 3], ['Semi-final', 1, 6], ['Final', 1, 8]] },
  ipl: { n: 'IPL', s: 'IPL', f: 't20', days: 1, lv: 9, tm: 'f', pts: 2, on: Array.from({ length: 14 }, (_, i) => { const d = 27 + i * 4; return d <= 31 ? [3, d] : d <= 61 ? [4, d - 31] : [5, d - 61] }), ko: [['Semi-final', 5, 26], ['Final', 5, 30]] },
  bbl: { n: 'Big Bash League', s: 'Big Bash', f: 't20', days: 1, lv: 9, tm: 'b', pts: 2, on: [[12, 12], [12, 16], [12, 20], [12, 26], [12, 30], [1, 2], [1, 6], [1, 9], [1, 13], [1, 17]], ko: [['Semi-final', 1, 21], ['Final', 1, 25]] },
  // India, on the dates of 2026-27. The matches in the later years keep the shape and change the opponents.
  i1: { n: 'ODIs', s: 'ODI', f: 'od', days: 1, lv: 10, tm: 'n', pts: 2, opp: 0, on: [[9, 27], [9, 30], [10, 3]] },
  wc: { n: 'World Cup', s: 'World Cup', f: 'od', days: 1, lv: 11, tm: 'w', pts: 2, on: every([10, 9], 9, 3), ko: [['Semi-final', 11, 9], ['Final', 11, 14]] },
  twc: { n: 'T20 World Cup', s: 'T20 World Cup', f: 't20', days: 1, lv: 11, tm: 'w', pts: 2, on: every([10, 17], 9, 2), ko: [['Semi-final', 11, 7], ['Final', 11, 10]] },
  i2: { n: 'T20Is', s: 'T20I', f: 't20', days: 1, lv: 10, tm: 'n', pts: 2, opp: 0, on: [[10, 6], [10, 9], [10, 11], [10, 14], [10, 17]] },
  i3: { n: 'T20Is', s: 'T20I', f: 't20', days: 1, lv: 10, tm: 'n', pts: 2, opp: 1, away: 1, on: [[10, 22], [10, 24], [10, 27], [10, 30], [11, 1]] },
  i4: { n: 'ODIs', s: 'ODI', f: 'od', days: 1, lv: 10, tm: 'n', pts: 2, opp: 1, away: 1, on: [[11, 4], [11, 7], [11, 10], [11, 13], [11, 15]] },
  i5: { n: 'Tests', s: 'Test', f: 'fc', days: 5, lv: 10, tm: 'n', opp: 1, away: 1, on: [[11, 19], [11, 27]] },
  i6: { n: 'ODIs', s: 'ODI', f: 'od', days: 1, lv: 10, tm: 'n', pts: 2, opp: 2, on: [[12, 13], [12, 16], [12, 19]] },
  i7: { n: 'T20Is', s: 'T20I', f: 't20', days: 1, lv: 10, tm: 'n', pts: 2, opp: 2, on: [[12, 22], [12, 24], [12, 27]] },
  i8: { n: 'ODIs', s: 'ODI', f: 'od', days: 1, lv: 10, tm: 'n', pts: 2, opp: 3, on: [[1, 3], [1, 6], [1, 9]] },
  i9: { n: 'Tests', s: 'Test', f: 'fc', days: 5, lv: 10, tm: 'n', opp: 4, on: [[1, 21], [1, 29], [2, 11], [2, 19], [2, 27]] },
}
const VS = [[4, 3, 5, 8, 0], [7, 2, 3, 6, 1], [6, 1, 4, 7, 2], [5, 0, 2, 8, 3]] // who India meet, year by year
export const foe = (s, k) => VS[(s.y - 2026) % 4][COMP[k].opp], nat = s => s.my?.[0] === 'o' ? s.my : 'n0', foeK = (s, k) => 'o' + foe(s, k) === nat(s) ? 'n0' : 'o' + foe(s, k), tour = (s, k) => `${COMP[k].n} ${COMP[k].away ? 'in' : 'against'} ${tn(s, foeK(s, k))}`
export const LV = { 1: 1, 2: 3, 3: 5, 4: 7, 5: 7, 7: 9, 9: 12, 10: 14 } // how hard the 3D match plays at each level
const rr = n => { const T = [...Array(n).keys()], out = []; for (let k = 0; k < n - 1; k++) { const g = []; for (let i = 0; i < n / 2; i++) g.push(k % 2 ? [T[i], T[n - 1 - i]] : [T[n - 1 - i], T[i]]); out.push(g); T.splice(1, 0, T.pop()) } return out }
const id = k => +k.slice(1)
export const tn = (s, k) => { const i = id(k); return k[0] === 'c' ? s.clubs[i] : k[0] === 'd' ? STATES[s.st].d[i] : k[0] === 'j' ? `${STATES[i].n} Under-19` : k[0] === 'k' ? `${STATES[i].n} Under-23` : k[0] === 't' ? s.tl[i] : k[0] === 'f' ? IPL[i].n : k[0] === 'b' ? BBL[i][0] : k[0] === 'n' ? 'India' : k[0] === 'o' ? NAT[i][0] : STATES[i].n }
export const short = (s, k) => k[0] === 'j' || k[0] === 'k' || k[0] === 's' ? STATES[id(k)].n : tn(s, k)
const blank = () => ({ p: 0, w: 0, l: 0, d: 0, pt: 0, rf: 0, bf: 0, ra: 0, ba: 0 })
export function build(s, key) {
  const C = COMP[key]; let groups; if (C.tm === 'c') groups = [s.clubs.map((_, i) => 'c' + i)]; else if (C.tm === 'd') groups = [[0, 1, 2, 3].map(i => 'd' + i)]; else if (C.tm === 't') groups = [[0, 1, 2, 3, 4, 5].map(i => 't' + i)]; else if (C.tm === 'n') groups = [[C.away ? foeK(s, key) : nat(s), C.away ? nat(s) : foeK(s, key)]]; else if (C.tm === 'w') { const last = nat(s) === 'o8' ? 'o7' : 'o8'; groups = [['n0', ...NAT.map((_, i) => 'o' + i).filter(k => k !== last)]] } else if (C.tm === 'b') groups = [BBL.map((_, i) => 'b' + i)]; else if (C.tm === 'f') groups = [IPL.map((_, i) => 'f' + i)]; else groups = ['A', 'B', 'C', 'D', 'P'].map(g => STATES.filter(t => t.g === g).map(t => C.tm + t.id))
  let on = C.on?.map(([m, d]) => md(s.y, m, d)); if (C.lv === 1) { const a = key === 'club' ? md(s.y, 6, 7) : key === 'shield' ? md(s.y, 11, 1) : md(s.y, 3, 14); on = []; for (let d = a; on.length < (key === 'club' ? 14 : 7); d++) if (wday(s, d) === 0) on.push(d) }
  const rounds = on.map(d => ({ d, M: [] })); groups.forEach(g => { const L = rr(g.length); on.forEach((_, k) => { if (key === 'ipl' ? k < 14 : key === 'bbl' ? k < 10 : C.tm === 'n' ? true : k < L.length * (key === 'club' ? 2 : 1)) L[k % L.length].forEach(([a, b]) => rounds[k].M.push(k >= L.length ? [g[b], g[a]] : [g[a], g[b]])) }) })
  const c = { k: key, groups, rounds, T: Object.fromEntries(groups.flat().map(k => [k, blank()])), P: {}, ko: (C.ko || []).map(([n, m, d]) => ({ n, d: md(s.y, m, d), M: null })) }
  if (key === 'club') c.ko = [{ n: 'Final', d: on[13] + 7, M: null }]; if (key === 'shield' || key === 'summer') c.ko = [{ n: 'Final', d: on[6] + 7, M: null }]; return s.comps[key] = c
}
const nrr = t => t.bf ? t.rf / t.bf * 6 - t.ra / Math.max(1, t.ba) * 6 : 0
export const table = (c, g) => [...c.groups[g]].map(k => ({ k, ...c.T[k], n: nrr(c.T[k]) })).sort((a, b) => b.pt - a.pt || b.w - a.w || b.n - a.n || (a.k < b.k ? -1 : 1))
export const groupOf = (c, k) => c.groups.findIndex(g => g.includes(k))
/** Is this competition's group stage played out? Then the next knock-out round gets its teams. */
export function advance(s, c) {
  if (c.rounds.some(r => r.M.some(m => !m[2]))) return; const q = c.ko.find(k => !k.M); if (!q) return; const at = c.ko.indexOf(q), prev = c.ko[at - 1]; if (prev && prev.M.some(m => !m[2])) return
  if (prev) { const w = prev.M.map(m => m[2].w); q.M = Array.from({ length: Math.floor(w.length / 2) }, (_, i) => [w[i * 2], w[i * 2 + 1]]); return }
  if (c.groups.length > 1) { const t = [0, 1, 2, 3].map(g => table(c, g)); q.M = [[t[0][0].k, t[1][1].k], [t[2][0].k, t[3][1].k], [t[1][0].k, t[0][1].k], [t[3][0].k, t[2][1].k]]; return }
  const t = table(c, 0); q.M = c.ko.length === 1 ? [[t[0].k, t[1].k]] : [[t[0].k, t[3].k], [t[1].k, t[2].k]]
}
export const allRounds = c => [...c.rounds, ...c.ko.filter(k => k.M)]
// ── Squads ──
const memo = new WeakMap(), cache = s => { let m = memo.get(s); if (!m || m.y !== s.y || m.v !== s.sv) memo.set(s, m = { y: s.y, v: s.sv, L: {} }); return m.L }
/** Everybody with a lasting life in this world, by number. */
export const person = (s, id) => { const L = cache(s); if (!L.idx) L.idx = new Map([...s.sen.flat(), ...s.u19, ...s.u23, ...s.mates, ...s.os, ...Object.values(s.nt || {}).flat()].map(p => [p.id, p])); return L.idx.get(id) }
/** Names already in use around you, so nobody shares one. */
export const known = s => new Set([s.h?.n, ...(s.sen[s.st] || []), ...s.u19, ...s.u23, ...s.mates].map(p => p?.n || p))
const gen = (s, key, n, q, names, age, roles) => { const r = mix(hash(`${s.seed}:${s.y}:${key}`)), used = known(s); return Array.from({ length: n }, (_, i) => make(r, { id: `${key}:${i}`, names, q, role: roles?.[i] || shape(i), age: age[0] + Math.floor(r() * (age[1] - age[0] + 1)), used })) }
/** Every town has its strong clubs. */
const CLUBS = [-3, 9, 0, 15, -1, 4, -2, 20]
export const youthQ = q => 40 + (q - 40) * .5, u23Q = q => 47 + (q - 47) * .62, distQ = q => 36 + (q - 45) * .28, clubQ = q => 31 + (q - 45) * .2
/** Everybody a team can choose from, without you. */
export function squad(s, key) {
  const L = cache(s); if (L[key]) return L[key].filter(p => !out(s, p)); const t = key[0], i = id(key), st = t === 'c' || t === 'd' || t === 't' ? s.st : i, S_ = STATES[st]; let l
  if (t === 'n') { const P = rank(s.sen.flat().filter(p => can(p)).map(p => ({ ...p, f: 0 })), 'od'), n = { bat: 9, wk: 3, ar: 6, pace: 7, spin: 6 }; l = P.filter(p => n[GROUP[p.r]]-- > 0).map(p => person(s, p.id)) }
  else if (t === 'o' && s.nt?.[key]) l = s.nt[key]
  else if (t === 'o' && s.real) l = s.os.filter(p => p.os === NAT[i][0] && can(p))
  else if (t === 'o') { const r = mix(hash(`${s.seed}:${s.y}:${key}`)); l = natSide(r, key, i, make, shape) }
  else if (t === 's') l = s.sen[i]
  else if (t === 'b') l = s.bb[i].map(x => person(s, x)).filter(Boolean)
  else if (t === 'f') l = s.fr[i].map(x => person(s, x)).filter(Boolean)
  else if (t === 'c') { const g = mix(hash(`${s.seed}:club${i}`)), q = clubQ(S_.q) + CLUBS[(i + (Math.abs(s.seed) % 8)) % 8] + gauss(g) * 1.5; l = i === s.club ? s.mates : gen(s, key, 14, q, namesIn(st, s.di), [17, 36]) }
  else if (t === 'j') l = i === s.st ? s.u19 : gen(s, key, 16, youthQ(S_.q) + 1, S_.names, [16, 18])
  else if (t === 'k') l = i === s.st ? s.u23 : gen(s, key, 16, u23Q(S_.q) + 1, S_.names, [19, 22])
  else if (t === 'd') { const own = [...s.u19, ...s.u23].filter(p => p.dis === i && p.a < 19); l = [...own, ...gen(s, key, 14, distQ(S_.q), namesIn(st, i), [16, 18])] }
  else l = [...s.sen[s.st].filter((_, k) => k % 6 === i), ...s.u23.filter((_, k) => k % 6 === i), ...gen(s, key, 11, u23Q(S_.q) - 5, S_.names, [19, 33])]
  L[key] = l; return l.filter(p => !out(s, p))
}
export const out = (s, p) => p.inj && p.inj > s.y * 400 + s.d
// ── Playing the others ──
const kick = (s, k) => (hash(`${s.seed}${s.y}${k}`) % 100) / 50
/** An eleven for a match. `you` is in the pool when you are with this side and fit. */
export function eleven(s, key, f, you) { const l = squad(s, key).filter(p => p.id !== 'hero' && ('no'.includes(key[0]) ? can(p, f) : 1)); for (const g of ['wk', 'pace', 'spin']) if (l.filter(p => GROUP[p.r] === g).length < (g === 'wk' ? 1 : 2)) { const q = [...(key === 's' + s.st ? s.u23 : key === 'k' + s.st ? s.u19 : [])].filter(p => GROUP[p.r] === g && !out(s, p) && !l.includes(p)); l.push(...q.slice(0, 2)) } if (you) l.push(you); let xi = choose(l, f); if (key[0] === 'f') xi = four(xi, l, f); if (key[0] === 'b') xi = four(xi, l, f, p => p.os !== 'Australia', 3); return xi }
export { four }
function four(xi, l, f, far = p => p.os, max = 4) { const K = p => p.r === 'wicket-keeper' && xi.filter(q => q.r === 'wicket-keeper').length < 2 ? 40 : 0; let o = xi.filter(far).sort((a, b) => look(a, f) + K(a) - look(b, f) - K(b)); while (o.length > max) { const p = o.shift(), r = rank(l.filter(q => !far(q) && !xi.includes(q) && GROUP[q.r] === GROUP[p.r]), f)[0] || rank(l.filter(q => !far(q) && !xi.includes(q)), f)[0]; if (!r) break; xi = xi.map(q => q === p ? r : q) } return xi }
export function setup(s, c, m, you) { const C = COMP[c.k], sides = m.slice(0, 2).map(k => { const mine = you && you.k === k, xi = eleven(s, k, C.f, mine ? s.h : null); return { xi, sd: side(k, tn(s, k), xi, C.f, kick(s, k)) } }); return sides }
export const begin = (s, c, S2, r, ko, toss) => S.start(COMP[c.k].f, S2[0].sd, S2[1].sd, { days: ko && COMP[c.k].koDays || COMP[c.k].days, R: r, toss, pitch: COMP[c.k].pitch || 0 })
/** Put a finished match into the table, the run lists and everybody's form. */
export function enter(s, c, round, i, m) {
  const M = round.M[i], C = COMP[c.k], ko = c.ko.includes(round); let win = m.win; if (ko && win < 0) { win = m.lead >= 0 ? m.lead : m.first; m.by = m.lead >= 0 ? 'the first-innings lead' : 'finishing higher in the table' }
  const sc = t => m.inn.filter(q => q.t === t).map(S.score).join(' and '); M[2] = { w: win < 0 ? null : M[win], by: m.by || '', a: sc(0), b: sc(1), lead: m.lead >= 0 ? M[m.lead] : null }
  const L = S.lines(m); for (const t of [0, 1]) for (const p of m.S[t].xi) { const x = L[p.id]; if (!x) continue; const q = c.P[p.id] ||= { n: p.n, k: M[t], m: 0, I: 0, o: 0, r: 0, b: 0, w: 0, c: 0, d: 0, h: 0 }; q.m++; q.I += x.I; q.o += x.o; q.r += x.r; q.b += x.b; q.w += x.w; q.c += x.c; q.d += x.d; for (const n of x.inn) q.h = Math.max(q.h, n[0]) }
  if (!ko) { const A = c.T[M[0]], B = c.T[M[1]]; A.p++; B.p++; if (C.f === 'fc') { if (win < 0) { A.d++; B.d++; const l = m.lead; [A, B].forEach((t, k) => t.pt += l < 0 ? 1 : l === k ? 3 : 1) } else { const W = win ? B : A, X = win ? A : B; W.w++; X.l++; W.pt += m.inns || m.by === '10 wickets' ? 7 : 6 } ; [A, B].forEach((t, k) => { t.rf += S.tot(m, k); t.bf += m.inn.filter(q => q.t === k).reduce((a, q) => a + q.balls, 0); t.ra += S.tot(m, 1 - k); t.ba += m.inn.filter(q => q.t !== k).reduce((a, q) => a + q.balls, 0) }) }
    else { const W = win ? B : A, X = win ? A : B, n = S.FMT[m.f].ov * 6; W.w++; X.l++; W.pt += C.pts; m.inn.forEach(q => { const t = q.t ? B : A, o = q.t ? A : B, bl = q.wk >= 10 ? n : q.balls; t.rf += q.runs; t.bf += bl; o.ra += q.runs; o.ba += bl }) } }
  forms(s, m, L, C.f); return M[2]
}
export function rainOff(c, round, i) { const M = round.M[i]; M[2] = { w: null, rain: 1, a: '', b: '' }; if (c.ko.includes(round)) M[2].w = M[0]; else for (const k of M.slice(0, 2)) { const t = c.T[k]; t.p++; t.d++; t.pt += (COMP[c.k].pts || 2) / 2 } }
/** How well somebody did in one match, out of ten. Five is an ordinary day for that role. */
export function mark(x, f, r, won) {
  if (!x) return 5; const U = { t20: [27, 1.25, 1.1], od40: [30, 1.05, 1.5], od: [36, 1.05, 1.5], fc: [62, 0, 3.1] }[f], bowls = r === 'pace-bowler' || r === 'spin-bowler', ar = r === 'all-rounder'; let v = 0
  if (x.b || x.o) { let q = x.r / U[0]; if (f !== 'fc' && x.b >= 8) q *= clamp((x.r / x.b * 6 / (f === 't20' ? 7.9 : 5.2)) ** .5, .75, 1.3); if (x.I && x.o < x.I && x.r > 8) q += .25; v += (q - (bowls ? .15 : 1)) * (bowls ? .8 : ar ? .75 : 1) * (q < 1 ? 2.2 : 1.7) } else if (!bowls) v -= .1
  if (x.d >= 6) { let q = x.w / U[2]; const eco = x.c / x.d * 6, par = f === 't20' ? 7.9 : f === 'fc' ? 3.1 : 5.1; q += clamp((par - eco) / par, -.6, .6) * (f === 'fc' ? .8 : 1.5); v += (q - (bowls || ar ? .95 : .3)) * (bowls ? 1.9 : 1.2) } return clamp(5 + v + (won ? .4 : -.2), 1, 10)
}
function forms(s, m, L, f) { for (const t of [0, 1]) for (const p of m.S[t].xi) { if (typeof p.id !== 'number') continue; const o = person(s, p.id); if (!o) continue; o.f = clamp((o.f || 0) * .82 + (mark(L[p.id], f, o.r, m.win === t) - 5) * .42, -4, 5) } }
export const leaders = (c, by, n = 10) => Object.entries(c.P).map(([i, p]) => ({ id: i, ...p })).filter(p => by === 'r' ? p.r : p.w).sort((a, b) => by === 'r' ? b.r - a.r || a.o - b.o : b.w - a.w || a.c - b.c).slice(0, n)
/** When a competition is over, keep the winner, the leaders and your own numbers, not everybody's. */
export function close(c) { const keep = new Set([...leaders(c, 'r', 8), ...leaders(c, 'w', 8)].map(p => p.id)); for (const k of Object.keys(c.P)) if (!keep.has(k) && k !== 'hero') delete c.P[k]; c.done = 1; const T_ = table(c, 0); c.win = c.ko.at(-1)?.M?.[0]?.[2]?.w || (COMP[c.k].tm === 'n' && T_[0].w === T_[1].w ? null : T_[0].k) }
