// The manager career. Any job from the first day, the same world, dates, tables and matches as the player career.
// What you can do with people depends on the job: an IPL side buys and sells, a state picks who lives there and a few guests, a country only selects.
import { STATES, HOMES, IPL } from './places.js'
import * as C from './comps.js'
import * as S from './sim.js'
import { R, mix, make, shape, clamp, good, look, rank, choose, order, side, queue, clubNames, shown, GROUP, GN, SQ, XI } from './people.js'
import { NAT, natSide, BBL, OSN } from './abroad.js'
import { world, ageAll, r_, ri, chance } from './life.js'
import { val } from './ipl.js'
import { can, listed } from './folk.js'
import * as T from './words.js'
const { COMP, md, tn, fmtD } = C, avg = l => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), dm = { day: 'numeric', month: 'long' }
export const CR = 1e7, PURSE = 130 * CR, MIN = 18, MAX = 25, OS = 8, FLOOR = 3e6
export const kind = k => ({ f: 'ipl', b: 'bbl', s: 'state', j: 'young', k: 'young', n: 'nation', o: 'nation' })[k[0]]
export const rate = (p, f = 'od') => Math.round(shown(good(p, f)))
const STARTS = { ipl: [12, 15], state: [10, 1], young: [10, 1], nation: [9, 14], bbl: [11, 20] }
/** Which competitions run in this world for this job. */
const comps = s => { const k = kind(s.my), L = ['ranji', 'smat', 'vht', 'ipl']; if (s.my[0] === 'j') L.push('mankad', 'cooch'); if (s.my[0] === 'k') L.push('ck'); if (k === 'bbl') L.push('bbl'); if (k === 'nation') { const w = s.y % 4 === 3 ? 'wc' : s.y > 2026 && s.y % 2 === 0 ? 'twc' : null; if (w) L.push(w, 'i6', 'i7', 'i8', 'i9'); else L.push('i1', 'i2', 'i3', 'i4', 'i5', 'i6', 'i7', 'i8', 'i9') } return L }
export function newBoss(name, my, seed = Date.now() | 0) {
  const st = 'sjk'.includes(my[0]) ? +my.slice(1) : my[0] === 'f' ? IPL[+my.slice(1)].st : 36, s = { v: 3, mode: 'boss', id: 'b' + Date.now().toString(36), seed, rs: seed, y: 2026, d: 0, sv: 0, st, di: 0, club: 0, label: name, me: { n: name, a: 38, rep: 50 }, my, nid: 1, comps: {}, ev: [], inbox: [], press: [], log: [], cards: [], sen: [], u19: [], u23: [], mates: [], os: [], fr: [], con: {}, nt: {}, past: [], trust: 60, warned: 0, trip: null }
  world(s); s.clubs = clubNames(r_(s), st, 0); s.fr.forEach((l, f) => fit(s, l, f)); take(s, my, 1); return s
}
/** What a man would cost on an ordinary day. */
const scale = new WeakMap()
/** The market moves with the people in it: the best ten cost about 20 crore, the 230th the lowest price. */
function market(s) { const m = scale.get(s); if (m?.y === s.y) return m; const v = [...s.sen.flat(), ...s.os].map(p => val(s, p)).sort((a, b) => b - a), top = avg(v.slice(0, 10)), low = v[230], q = { y: s.y, low, k: Math.log(20 * CR / FLOOR) / (top - low) }; scale.set(s, q); return q }
export const worth = (s, p) => { const m = market(s); return Math.round(clamp(FLOOR * Math.exp(Math.max(0, val(s, p) - m.low) * m.k), FLOOR, 26 * CR) / 5e5) * 5e5 }
const men = (s, f) => s.fr[f].map(i => C.person(s, i)).filter(Boolean)
export const spent = (s, f) => s.fr[f].reduce((a, i) => a + (s.con[i] || FLOOR), 0), purse = (s, f) => PURSE - spent(s, f)
/** First contracts, made to fit under the purse. */
function fit(s, l, f) { const w = l.map(i => worth(s, C.person(s, i))), k = Math.min(s.bought ? 4 : 1, (s.bought ? 126 * CR - Math.max(12 * CR, s.bought.reduce((a, b) => a + (b[1] === f ? b[2] : 0), 0)) : 102 * CR) / w.reduce((a, b) => a + b, 0)); l.forEach((i, n) => { s.con[i] = Math.max(FLOOR, Math.min(27 * CR, Math.round(w[n] * k / 5e5) * 5e5)) }) }
// ── Taking a job ──
export function take(s, key, first) {
  s.my = key; s.xi = {}; s.plan = { go: 1, at: 1 }; s.trust = 60; s.warned = 0; s.since = s.y; s.sv++; if ('sjk'.includes(key[0]) && s.st !== +key.slice(1)) { s.st = +key.slice(1); s.u19 = []; s.u23 = []; if (!first) ageFill(s) } if (key[0] === 'o' && !s.real && !s.nt[key]) { const r = mix(s.seed + 5); s.nt[key] = natSide(r, key, +key.slice(1), make, shape, 34).map(p => ({ ...p, id: s.nid++ })) }
  if (key[0] === 'b') { if (first) bbYear(s, 1); s.wcap = Math.max(2.3e6, wages(s) + 15e4) }
  if (first) { year(s, md(s.y, ...STARTS[kind(key)])); if (kind(key) === 'ipl') { release(s, -1); note(s, `The auction is tomorrow. You have ${T.money(purse(s, +key.slice(1)))} to spend.`) } if (!first) return }
  s.log.push({ y: s.y, d: s.d, t: `Took charge of ${tn(s, key)}` }); s.want = expect(s)
}
const ageFill = s => { const t = STATES[s.st]; const used = C.known(s), r = r_(s); while (s.u19.length < 22) s.u19.push(make(r, { id: s.nid++, names: t.names, q: C.youthQ(t.q), role: shape(s.u19.length), age: ri(s, 16, 18), used })); while (s.u23.length < 20) s.u23.push(make(r, { id: s.nid++, names: t.names, q: C.u23Q(t.q), role: shape(s.u23.length), age: ri(s, 19, 22), used })); s.sv++ }
const EVN = { squad: 'Name your squad', keep: 'Say who you keep', auction: 'IPL auction', review: 'End of the year' }
/** Start a season's calendar, from a day in it. */
function year(s, from = 0) {
  s.d = from; s.comps = {}; s.fin = {}; s.pick = {}; s.ev = []; s.sv++; for (const k of comps(s)) { const c = C.build(s, k); if (c.rounds[0].d < from) delete s.comps[k] }
  const E = (m, d, t, x) => { const q = md(s.y, m, d); if (q >= from) s.ev.push({ d: q, t, ...x }) }, me = ['ipl', 'bbl'].includes(kind(s.my))
  E(11, 15, 'keep'); E(12, 16, 'auction'); E(5, 31, 'review'); if (!me) for (const [k, c] of Object.entries(s.comps)) if (mine(s, k)) s.ev.push({ d: Math.max(from, c.rounds[0].d - 8), t: 'squad', c: k })
  s.ev.sort((a, b) => a.d - b.d); s.want = expect(s)
}
export const mine = (s, k) => s.comps[k]?.groups.some(g => g.includes(s.my))
export const dates = s => s.ev.filter(e => !e.z && (e.t !== 'keep' || kind(s.my) === 'ipl') && (e.t !== 'squad' || !s.pick[e.c])).map(e => ({ d: e.d, t: e.t, c: e.c, n: e.t === 'squad' ? `Squad for the ${name(s, e.c)}` : EVN[e.t] }))
export const name = (s, k) => COMP[k].tm === 'n' ? C.tour(s, k) : COMP[k].n
export function fixtures(s) { const all = []; for (const [k, c] of Object.entries(s.comps)) { if (c.done || !mine(s, k)) continue; const D = COMP[k]; for (const r of C.allRounds(c)) { if (r.d < s.d) continue; const i = r.M.findIndex(m => m.slice(0, 2).includes(s.my)); if (i < 0 || r.M[i][2]) continue; const m = r.M[i], ko = c.ko.includes(r); all.push({ c: k, r, i, d: r.d, days: ko && D.koDays || D.days, key: s.my, opp: m[0] === s.my ? m[1] : m[0], ko: ko ? r.n : null }) } } return all.sort((a, b) => a.d - b.d) }
export const next = s => fixtures(s)[0]
const post = (s, from, sub, text) => { s.inbox.unshift({ id: s.nid++, y: s.y, d: s.d, from, sub, text }); s.inbox.length = Math.min(s.inbox.length, 40) }
const news = (s, a) => { if (!a) return; s.press.unshift({ id: s.nid++, y: s.y, d: s.d, ...a }); s.press.length = Math.min(s.press.length, 40) }
const note = (s, t, k = '') => { s.trip ||= { from: s.d, y: s.y, items: [], M: [] }; s.trip.items.push({ d: s.d, t, k }) }
// ── Time ──
export function go(s, to, how = 'all') {
  s.trip = { from: s.d, y: s.y, items: [], M: [] }; s.stop = null; s.seen = 0; let g = 0; const halt = w => { s.stop = w; s.trip.to = s.d; s.trip.why = w; return w }
  while (g++ < 800) {
    if (s.auc && !s.auc.done) return halt('auction'); const e = s.ev.find(x => !x.z && x.d <= s.d); if (e) { const w = EV[e.t](s, e); if (w) return halt(w); e.z = 1; continue }
    const m = next(s); if (m && m.d === s.d) { if (how === 'mine' || s.d >= to) return halt('match'); quick(s, m); continue }
    others(s); if (s.d >= to) return halt(null); s.d++; if (C.wday(s, s.d) === 1) for (const p of C.squad(s, s.my)) if (R(s) < .008) { p.inj = s.y * 400 + s.d + ri(s, 2, 7) * 7; note(s, `${p.n} is hurt and out until ${fmtD(s, p.inj - s.y * 400, dm)}.`, 'hurt'); s.sv++ }
  }
  return halt(null)
}
function others(s) { for (const c of Object.values(s.comps)) { if (c.done) continue; for (const r of C.allRounds(c)) if (r.d === s.d) r.M.forEach((m, i) => { if (m[2]) return; const g = S.run(C.begin(s, c, C.setup(s, c, m), r_(s), c.ko.includes(r)), r_(s)); C.enter(s, c, r, i, g) }); C.advance(s, c); if (c.ko.length ? c.ko.every(k => k.M?.every(m => m[2])) : c.rounds.every(r => r.M.every(m => m[2]))) over(s, c) } }
function over(s, c) {
  C.close(c); const D = COMP[c.k], N = name(s, c.k); if (c.win) news(s, T.cupNews(s, c, N, false)); if (!mine(s, c.k)) return; const g = C.groupOf(c, s.my), at = C.table(c, g).findIndex(t => t.k === s.my) + 1, ko = c.ko.filter(k => k.M?.some(m => m.slice(0, 2).includes(s.my))).at(-1)?.n, won = c.win === s.my, W = s.want?.[c.k]
  const got = won ? 4 : ko === 'Final' ? 3 : ko === 'Semi-final' ? 2 : ko === 'Quarter-final' ? 1 : 0, n = c.groups[g].length, sc = D.tm === 'n' ? (won ? 1 : c.win ? -1 : 0) : (got * 1.1 + (n - at) / n * 2) - (W?.v ?? 2); s.fin[c.k] = { at, of: n, ko, won, sc }
  s.trust = clamp(s.trust + sc * (D.tm === 'n' ? 5 : 7) + (won && D.tm !== 'n' ? 10 : 0), 0, 100); s.me.rep = clamp(s.me.rep + sc * (D.tm === 'n' ? .6 : 1.4) + (won && D.tm !== 'n' ? 4 : 0), 5, 99); if (won) { (s.me.cups ||= []).push({ y: s.y, n: N, t: tn(s, s.my) }); s.log.push({ y: s.y, d: s.d, t: `Won the ${N} with ${tn(s, s.my)}` }); note(s, `You won the ${N}.`, 'win') } else note(s, D.tm === 'n' ? c.win ? `You lost the ${N}.` : `The ${N} ended level.` : `The ${N} is over. You went out ${ko ? `in the ${ko.toLowerCase()}` : `${T.nth(at)} of ${n}`}.`, 'miss')
  if (s.trust < 30 && !s.warned) { s.warned = 1; post(s, BOARD(s), 'We need to talk', `We asked for more in the ${N}. If the rest of the season goes the same way, we will look for someone else in June.`) }
}
export const BOARD = s => ({ ipl: 'The owners', bbl: 'The club', state: 'The state association', young: 'The state association', nation: 'The board' })[kind(s.my)]
/** What the people above you expect, from how strong you are against the others. */
function expect(s) { const o = {}; for (const [k, c] of Object.entries(s.comps)) if (mine(s, k)) { const f = COMP[k].f, g = c.groups[C.groupOf(c, s.my)], P = g.map(x => ({ x, v: avg(C.eleven(s, x, f).map(p => good(p, f))) })).sort((a, b) => b.v - a.v), at = P.findIndex(q => q.x === s.my) + 1, n = g.length; o[k] = COMP[k].tm === 'n' ? { t: at === 1 ? 'Win the series.' : 'Do not lose the series.' } : { at, v: at === 1 ? 2.7 : at <= 2 ? 2.2 : at <= 4 ? 1.6 : at <= n / 2 ? 1 : .4, t: at === 1 ? 'Reach the semi-finals.' : at <= 2 ? c.groups.length > 1 ? 'Reach the quarter-finals.' : 'Reach the last four.' : at <= 4 ? c.groups.length > 1 ? 'Finish in the top three.' : 'Reach the last four.' : at <= n / 2 + 1 ? `Finish in the top ${Math.ceil(n / 2)}.` : 'Stay off the bottom.' } } return o }
// ── Your eleven ──
/** Everybody you can pick from today, for this competition. */
export function pool(s, k) { const P = s.pick[k]; if (P) { const l = P.map(i => C.person(s, i)).filter(p => p && !C.out(s, p)), add = f => { const x = squadPool(s, k).find(p => !C.out(s, p) && !l.includes(p) && f(p)); if (x) l.push(x) }; if (!l.some(p => p.r === 'wicket-keeper')) add(p => p.r === 'wicket-keeper'); for (let n = 0; n < 5 && l.filter(p => ['ar', 'pace', 'spin'].includes(GROUP[p.r])).length < 5; n++) add(p => ['ar', 'pace', 'spin'].includes(GROUP[p.r])); for (let n = 0; n < 11 && l.length < 11; n++) add(() => 1); return l } const l = C.squad(s, s.my); if (!l.some(p => p.r === 'wicket-keeper')) { const all = s.my[0] === 'f' ? s.fr[+s.my.slice(1)].map(i => C.person(s, i)) : s.my[0] === 's' ? [...s.sen[s.st], ...s.u23] : s.my[0] === 'j' ? s.u19 : s.my[0] === 'k' ? [...s.u23, ...s.u19] : s.nt[s.my] || C.squad(s, s.my), w = all.filter(p => p?.r === 'wicket-keeper').sort((a, b) => (a.inj || 0) - (b.inj || 0) || b.a - a.a)[0]; if (w) l.push(w) } return s.my === 'n0' || s.my[0] === 'o' ? rank(l, COMP[k]?.f || 'od').slice(0, 30) : l }
/** Your eleven in batting order: what you set, with the gaps filled when somebody is hurt. */
export function eleven(s, k) {
  const f = COMP[k].f, l = pool(s, k), auto = () => { let x = choose(l, f); if (s.my[0] === 'f') x = C.four(x, l, f); return order(x, f) }, set = s.xi[k]; if (!set) return auto(); const by = new Map(l.map(p => [p.id, p])), out = set.map(i => by.get(i)).filter(Boolean); if (out.length === 11) return out
  const left = rank(l.filter(p => !out.includes(p)), f); while (out.length < 11 && left.length) { const need = !out.some(p => p.r === 'wicket-keeper') ? 'wk' : out.filter(p => p.w > 25 && p.r !== 'wicket-keeper').length < 5 ? 'b' : 0, os = 'fb'.includes(s.my[0]) && out.filter(p => far(s, p)).length >= inXI(s), i = left.findIndex(p => !(os && far(s, p)) && (need === 'wk' ? p.r === 'wicket-keeper' : need === 'b' ? ['ar', 'pace', 'spin'].includes(GROUP[p.r]) : 1)); out.push(...left.splice(i < 0 ? 0 : i, 1)) } return out.length === 11 ? out : auto()
}
/** Why an eleven is not allowed, or null. */
export function wrong(s, xi) { const wk = xi.some(p => p.r === 'wicket-keeper'), b = xi.filter(p => ['ar', 'pace', 'spin'].includes(GROUP[p.r])).length; return xi.length !== 11 ? `You have ${xi.length} of 11.` : !wk ? 'You need a wicketkeeper.' : b < 5 ? `You need five people who bowl. You have ${b}.` : 'fb'.includes(s.my[0]) && xi.filter(p => far(s, p)).length > inXI(s) ? `Only ${inXI(s) === 4 ? 'four' : 'three'} overseas players can play.` : null }
// ── Matches ──
function begin(s, m) { const c = s.comps[m.c], M = m.r.M[m.i], f = COMP[m.c].f, u = M[0] === s.my ? 0 : 1, S2 = C.setup(s, c, M); S2[u] = { sd: { ...side(s.my, tn(s, s.my), eleven(s, m.c), f, 1, 1), ...s.plan } }; return C.begin(s, c, S2, r_(s), !!m.ko) }
export function quick(s, m = next(s)) { return settle(s, m, S.run(begin(s, m), r_(s))) }
export function open(s, m = next(s)) { s.live = { c: m.c, d: m.d, i: m.i, ko: m.ko, opp: m.opp, g: begin(s, m) }; return s.live }
export const again = s => { const P = s.live, c = s.comps[P.c], r = C.allRounds(c).find(x => x.d === P.d && x.M[P.i]?.includes(s.my)); return { c: P.c, r, i: P.i, d: P.d, key: s.my, opp: P.opp, ko: P.ko, days: P.ko && COMP[P.c].koDays || COMP[P.c].days } }
const STOPS = { t20: [36, 90], od: [60, 180, 240], od40: [48, 192] }
/** Play on to the next point where a manager would say something. With all, to the end. */
export function on(s, all) {
  const P = s.live, g = P.g, u = g.S.findIndex(x => x.k === s.my); Object.assign(g.S[u], s.plan); const n0 = g.inn.length, b0 = S.cur(g).balls, d0 = g.f === 'fc' ? S.dayOf(g) : 0; P.mo = null; S.run(g, r_(s), all ? undefined : x => { const i = S.cur(x); if (x.inn.length === n0 && i.balls === b0) return false; if (x.inn.length !== n0) return true; const mo = i.balls % 6 === 0 && star(s, x, u); if (mo) { P.mo = mo; return true } return x.f === 'fc' ? S.dayOf(x) !== d0 : STOPS[x.f].includes(i.balls) }); if (g.done) { const r = settle(s, again(s), g); s.live = null; return r } return null
}
/** A finish worth playing yourself, and whose it is. */
function star(s, g, u) { const i = S.cur(g), bat = i.t === u, X = g.S[u].xi; if (bat) { for (const k of [i.s, i.ns]) { const m = S.moment(g, X[k].id, ['chase', 'survive']); if (m) return { ...m, id: X[k].id } } return null } const L = X.map((p, k) => ({ p, k })).filter(q => q.p.w >= 40).sort((a, b) => b.p.w - a.p.w); for (const q of L) { const m = S.moment(g, q.p.id, ['defend', 'hunt']); if (m) return { ...m, id: q.p.id } } return null }
export function played(s, o) { const P = s.live, r = r_(s), M = P.mo; S.apply(P.g, M.id, M, o, r); P.mo = null; if (P.g.done) { const c = settle(s, again(s), P.g); s.live = null; return c } return null }
const card = (s, m, g, res) => { const b = g.S.findIndex(x => x.k === s.my), w = res.w ? res.w === s.my ? 1 : -1 : 0; return { id: `${s.y}:${s.d}:${m.c}`, y: s.y, d: s.d, c: m.c, comp: name(s, m.c), ko: m.ko, us: tn(s, s.my), opp: tn(s, m.opp), w, res: w > 0 ? `Won by ${res.by}` : w < 0 ? `Lost by ${res.by}` : 'Drawn', sc: [0, 1].map(k => g.inn.filter(i => i.t === (k ? 1 - b : b)).map(S.score).join(' & ')), inn: T.innings(g, b) } }
function settle(s, m, g) {
  const c = s.comps[m.c], res = C.enter(s, c, m.r, m.i, g), k = card(s, m, g, res), u = g.S.findIndex(x => x.k === s.my), pw = x => avg(x.xi.map(p => p.b).sort((a, b) => b - a).slice(0, 7)) + avg(x.xi.map(p => p.w).sort((a, b) => b - a).slice(0, 5)), edge = clamp((pw(g.S[u]) - pw(g.S[1 - u])) / 40, -.6, .6), d = k.w > 0 ? 1.6 - edge * 1.8 : k.w < 0 ? -1.6 - edge * 1.8 : -edge
  s.trust = clamp(s.trust + d, 0, 100); s.me.rep = clamp(s.me.rep + d * .12, 5, 99); s.me.m = (s.me.m || 0) + 1; if (k.w > 0) s.me.w = (s.me.w || 0) + 1; s.cards.unshift(k); s.cards.length = Math.min(s.cards.length, 20); s.trip?.M.push(k); others(s); return k
}
// ── Buying and selling ──
/** Every other side lets its weakest few go before the auction. You choose your own. */
function release(s, me) { if (s.bought) return; s.fr.forEach((l, f) => { if (f === me) return; const M = men(s, f), n = {}; M.forEach(p => { const g = GROUP[p.r]; n[g] = (n[g] || 0) + 1 }); const P = M.sort((a, b) => val(s, a) - s.con[a.id] / CR * .5 - val(s, b) + s.con[b.id] / CR * .5).filter(p => n[GROUP[p.r]]-- > { bat: 4, wk: 1, ar: 2, pace: 3, spin: 2 }[GROUP[p.r]]), out = P.slice(0, 4 + Math.floor(R(s) * 4)), big = P.slice(8).filter(p => s.con[p.id] > 4 * CR); if (big.length && R(s) < .55) out.push(big[Math.floor(R(s) * big.length)]); drop(s, f, out.map(p => p.id)) }); }
export function drop(s, f, ids) { s.fr[f] = s.fr[f].filter(i => !ids.includes(i)); ids.forEach(i => delete s.con[i]); s.sv++ }
const NEED = { bat: 7, wk: 2, ar: 4, pace: 6, spin: 4 }
/** The most a side would pay for a man, given its holes and its money. */
function limit(s, f, p, luck) { const M = men(s, f); if (M.length >= MAX || (p.os && M.filter(q => q.os).length >= OS)) return 0; const g = GROUP[p.r], have = M.filter(q => GROUP[q.r] === g), best = have.filter(q => val(s, q) > val(s, p)).length, hole = NEED[g] - have.length, free = purse(s, f) - Math.max(0, MIN - M.length - 1) * FLOOR; if (free < FLOOR || (hole <= 0 && best >= 2)) return 0; return Math.min(free, 29 * CR, free * .7 + FLOOR, (g === 'wk' && !have.length ? 2 * CR : 0) + worth(s, p) * (hole > 2 ? 1.5 : hole > 0 ? 1.1 : .6) * (best < 2 ? 1.35 : .8) * (.55 + luck * .95)) }
const step = p => p < CR ? 5e5 : p < 2 * CR ? 1e6 : p < 5 * CR ? 2e6 : 2.5e6
export function startAuction(s) { const names = new Set((s.bought || []).map(b => b[0])); s.bought = null; const taken = new Set(s.fr.flat()), P = [...s.sen.flat(), ...s.os].filter(p => !taken.has(p.id) && listed(p)).sort((a, b) => val(s, b) - val(s, a)), first = P.filter((p, i) => i < 150 || names.has(p.id)), sets = [first.slice(0, 12), first.slice(12, 50), first.slice(50)].map(l => l.map(p => [R(s), p.id]).sort((a, b) => a[0] - b[0]).map(q => q[1])).flat(); s.auc = { lots: sets, i: -1, sold: [], star: [], round: 1 }; lot(s) }
function lot(s) { const a = s.auc; a.i++; if (a.i >= a.lots.length || s.fr.every((_, f) => men(s, f).length >= MAX)) { if (a.round < 3 && s.fr.some((_, f) => men(s, f).length < MIN)) { a.round++; const t = new Set(s.fr.flat()), P = [...s.sen.flat(), ...s.os].filter(p => !t.has(p.id) && listed(p)); a.lots = rank(P, 't20').slice(0, 160).map(p => p.id); a.i = -1; return lot(s) } return finish(s) } const p = C.person(s, a.lots[a.i]), base = Math.max(FLOOR, Math.min(2 * CR, Math.round(worth(s, p) * .35 / 5e6) * 5e6)); a.bid = { id: p.id, base, p: 0, by: null, lim: s.fr.map((_, f) => limit(s, f, p, R(s))) }; raise(s, null) }
/** Let the other sides answer the price on the table. */
function raise(s, me) { const b = s.auc.bid, mineF = kind(s.my) === 'ipl' ? +s.my.slice(1) : -1; let g = 0; while (g++ < 400) { const ask = b.by == null ? b.base : b.p + step(b.p), L = b.lim.map((v, f) => ({ f, v })).filter(x => x.f !== mineF && x.f !== b.by && x.v >= ask); if (!L.length) return; if (b.by != null && b.by !== mineF && me == null && L.length === 1 && b.lim[b.by] < ask + step(ask)) { b.by = L[0].f; b.p = ask; return } const x = L[Math.floor(R(s) * L.length)]; b.by = x.f; b.p = ask; if (me != null) return } }
export const ask = s => { const b = s.auc.bid; return b.by == null ? b.base : b.p + step(b.p) }
export const canBid = s => { const f = +s.my.slice(1), M = men(s, f), p = C.person(s, s.auc.bid.id); return M.length >= MAX ? 'Your squad is full.' : p.os && M.filter(q => q.os).length >= OS ? 'You have eight overseas players.' : ask(s) > purse(s, f) - Math.max(0, MIN - M.length - 1) * FLOOR ? 'Not enough money left.' : null }
/** You raise your hand. Returns 1 if nobody goes higher and he is yours. */
export function bid(s) { const b = s.auc.bid, f = +s.my.slice(1); b.p = ask(s); b.by = f; raise(s, f); if (b.by === f) { hammer(s); return 1 } return 0 }
export function hammer(s) { const a = s.auc, b = a.bid, p = C.person(s, b.id); if (b.by != null) { s.fr[b.by].push(b.id); s.con[b.id] = b.p; s.sv++; a.sold.unshift({ id: b.id, n: p.n, r: p.r, f: b.by, p: b.p }) } a.last = b.by == null ? { n: p.n } : a.sold[0]; lot(s) }
/** Skip on until a man you marked comes up, or to the end with your staff bidding for you. */
export function skip(s, staff) { const f = kind(s.my) === 'ipl' ? +s.my.slice(1) : -1; let g = 0; while (s.auc && !s.auc.done && g++ < 900) { if (staff && f >= 0) { const l = limit(s, f, C.person(s, s.auc.bid.id), R(s)), b = s.auc.bid, id = b.id; let k = 0; while (s.auc.bid?.id === id && !canBid(s) && ask(s) <= l && k++ < 300) if (bid(s)) break; if (s.auc.done || s.auc.bid?.id !== id) continue } hammer(s); if (!staff && !s.auc.done && s.auc.star.includes(s.auc.bid.id)) return } }
function finish(s) { const a = s.auc; a.done = 1; a.bid = null; s.sv++; const t = a.sold.reduce((x, y) => y.p > (x?.p || 0) ? y : x, null); if (t) news(s, { p: 'The Morning Wicket', h: `${t.n} sold for ${T.money(t.p)}`, b: [`${IPL[t.f].n} paid the highest price of the auction.`, `${a.sold.length} players were sold in all.`] }) }
/** Trades are open except in the weeks around the auction and during the season. */
export const windowOpen = s => s.d < md(s.y, 12, 9) || (s.d > md(s.y, 12, 23) && s.d < md(s.y, 3, 20))
/** Ask another side for a man, for money. They want more for somebody who plays every week. */
export function price(s, id) { const p = C.person(s, id), f = s.fr.findIndex(l => l.includes(id)), at = queue([...men(s, f)], p, 't20').at; return Math.round(Math.min(30 * CR, Math.max(s.con[id], worth(s, p)) * (at <= 1 ? 1.9 : at <= XI[GROUP[p.r]] ? 1.45 : 1.05)) / 5e5) * 5e5 }
export function buy(s, id) { const f = +s.my.slice(1), p = C.person(s, id), from = s.fr.findIndex(l => l.includes(id)), c = price(s, id); if (!windowOpen(s)) return 'Trades are closed.'; if (men(s, f).length >= MAX) return 'Your squad is full.'; if (p.os && men(s, f).filter(q => q.os).length >= OS) return 'You have eight overseas players.'; if (c > purse(s, f)) return `You are ${T.money(c - purse(s, f))} short.`; if (men(s, from).length <= MIN) return `${IPL[from].n} can't let anyone go.`; s.fr[from] = s.fr[from].filter(i => i !== id); s.fr[f].push(id); s.con[id] = c; s.sv++; s.log.push({ y: s.y, d: s.d, t: `Bought ${p.n} from ${IPL[from].n} for ${T.money(c)}` }); news(s, { p: 'The Morning Wicket', h: `${p.n} moves to ${tn(s, s.my)}`, b: [`${tn(s, s.my)} paid ${IPL[from].n} ${T.money(c)}.`] }); return null }
/** Who would take one of yours, and for how much. */
export function offers(s, id) { const me = +s.my.slice(1), p = C.person(s, id), r = mix(s.seed + id * 31 + s.y * 7 + Math.floor(s.d / 14)); return IPL.map((_, f) => ({ f, v: f === me ? 0 : Math.round(limit(s, f, p, r() * .8) / 5e5) * 5e5 })).filter(o => o.v >= FLOOR).sort((a, b) => b.v - a.v).slice(0, 3) }
export function sell(s, id, o) { const f = +s.my.slice(1), p = C.person(s, id); if (!windowOpen(s)) return 'Trades are closed.'; s.fr[f] = s.fr[f].filter(i => i !== id); s.fr[o.f].push(id); s.con[id] = o.v; s.sv++; s.log.push({ y: s.y, d: s.d, t: `Sold ${p.n} to ${IPL[o.f].n} for ${T.money(o.v)}` }); return null }
/** States may bring in three men from elsewhere before the season. They come if they would play. */
export const guests = s => s.sen[s.st].filter(p => p.from != null)
export function outside(s) { const q = STATES[s.st].q; return s.sen.flatMap((l, i) => i === s.st ? [] : rank(l, 'od').slice(11).map(p => ({ p, st: i }))).filter(x => good(x.p, 'od') < q + 9).sort((a, b) => good(b.p, 'od') - good(a.p, 'od')).slice(0, 40) }
export function invite(s, id) { if (guests(s).length >= 3) return 'You already have three from other states.'; const x = outside(s).find(q => q.p.id === id); if (!x) return 'He is staying where he is.'; const at = queue([...s.sen[s.st], x.p], x.p, 'od'); if (!at.in) return `He stays with his own state. He would be ${T.nth(at.at)} in line for ${at.of} places with you.`; s.sen[x.st] = s.sen[x.st].filter(p => p.id !== id); x.p.from = x.st; s.sen[s.st].push(x.p); s.sv++; s.log.push({ y: s.y, d: s.d, t: `${x.p.n} joined from ${STATES[x.st].n}` }); return null }
// ── The Big Bash ──
// A club signs people itself, under a wage limit in Australian dollars. Squads hold 16 to 20, at most six from outside Australia, and three of those can play.
const far = (s, p) => s.my[0] === 'b' ? p.os !== 'Australia' : p.os, inXI = s => s.my[0] === 'b' ? 3 : 4
export const wage = (s, p) => Math.round(clamp(38e3 * Math.exp((val(s, p) - 62) * .105), 38e3, 42e4) / 5e3) * 5e3, dollars = n => `A$${Math.round(n).toLocaleString('en-AU')}`
const club = (s, i) => s.bb[i].map(x => C.person(s, x)).filter(Boolean)
export const bbMen = s => club(s, +s.my.slice(1)), wages = s => bbMen(s).reduce((a, p) => a + wage(s, p), 0), room = s => Math.max(2.3e6, s.wcap || 0) - wages(s)
export const signOpen = s => s.d <= md(s.y, 12, 10)
/** Who has no Big Bash club and would get a game with you. */
export function free(s) { const t = new Set(s.bb.flat()), M = bbMen(s); return s.os.filter(p => !t.has(p.id) && p.a < 39 && queue([...M, p], p, 't20').in).sort((a, b) => val(s, b) - val(s, a)).slice(0, 80) }
export function sign(s, id) {
  const p = C.person(s, id), M = bbMen(s); if (!signOpen(s)) return 'Signings are closed until June.'; if (M.length >= 20) return 'Your squad is full. Let somebody go first.'; if (far(s, p) && M.filter(q => far(s, q)).length >= 6) return 'You have six overseas players.'; if (wage(s, p) > room(s)) return `You are ${dollars(wage(s, p) - room(s))} short.`
  s.bb[+s.my.slice(1)].push(id); s.sv++; s.log.push({ y: s.y, d: s.d, t: `Signed ${p.n}` }); news(s, { p: 'The Morning Wicket', h: `${p.n} signs for ${tn(s, s.my)}`, b: [`${tn(s, s.my)} have added ${p.n}, ${p.a}, to their Big Bash squad.`] }); return null
}
export function letGo(s, id) { const M = bbMen(s), p = C.person(s, id), i = +s.my.slice(1); if (!signOpen(s)) return 'Squads are fixed until the season ends.'; if (M.length <= 13) return 'You need to keep 13.'; if (p.r === 'wicket-keeper' && M.filter(q => q.r === p.r).length < 2) return 'He is your only keeper.'; s.bb[i] = s.bb[i].filter(x => x !== id); s.sv++; return null }
/** Between seasons: people retire, some contracts end at the other clubs, and every gap is filled. */
function bbYear(s, first) {
  const me = s.my[0] === 'b' ? +s.my.slice(1) : -1, r = r_(s), want = { bat: 5, wk: 2, ar: 3, pace: 4, spin: 2 }, rl = { bat: 'middle-order', wk: 'wicket-keeper', ar: 'all-rounder', pace: 'pace-bowler', spin: 'spin-bowler' }
  if (!first) s.bb = s.bb.map((l, i) => { const P = l.map(x => C.person(s, x)).filter(Boolean).sort((a, b) => val(s, b) - val(s, a)); return (i === me ? P : P.slice(0, Math.max(11, P.length - 4))).map(p => p.id) })
  for (let n = 0; n < 12; n++) for (let i = 0; i < 8; i++) {
    const M = club(s, i), c = {}; M.forEach(p => { c[GROUP[p.r]] = (c[GROUP[p.r]] || 0) + 1 }); const g = Object.keys(want).find(g => (c[g] || 0) < want[g]); if (M.length >= 16 && (!g || i === me && c.wk)) continue
    const t = new Set(s.bb.flat()), os = M.filter(p => p.os !== 'Australia').length; let p = s.os.filter(p => !t.has(p.id) && p.a < 38 && (!g || GROUP[p.r] === g) && (os < 3 || p.os === 'Australia') && val(s, p) < 78 && val(s, p) > 58).sort((a, b) => val(s, b) - val(s, a))[0]
    if (!p) { const [, f, l] = OSN[0], used = new Set(s.os.map(q => q.n)); p = make(r, { id: s.nid++, names: 'hindi', q: 64, role: g ? rl[g] : shape(n), age: ri(s, 19, 22) }); for (let k = 0; k < 60; k++) { p.n = `${f[Math.floor(r() * f.length)]} ${l[Math.floor(r() * l.length)]}`; if (!used.has(p.n)) break } p.os = 'Australia'; p.no = 'x'; s.os.push(p) }
    s.bb[i].push(p.id); s.sv++
  }
  if (me >= 0) s.wcap = Math.max(2.3e6, wages(s) + 15e4)
}
// ── What stops the calendar ──
const EV = {
  squad(s, e) { if (s.pick[e.c] || !s.comps[e.c]) return null; const f = COMP[e.c].f, l = squadPool(s, e.c); s.sel = { c: e.c, ids: choose(l, f, SQ).map(p => p.id) }; return 'squad' },
  keep(s) { if (kind(s.my) !== 'ipl') { release(s, -1); return null } if (s.kept === s.y) { release(s, +s.my.slice(1)); return null } return 'keep' },
  auction(s) { if (s.auc?.done && s.auc.y === s.y) return null; if (s.bought && kind(s.my) !== 'ipl') { let t = null; for (const b of s.bought) { if (s.fr[b[1]].length >= MAX) continue; s.fr[b[1]].push(b[0]); s.con[b[0]] = b[2]; if (!t || b[2] > t[2]) t = b } s.bought = null; s.sv++; if (t) news(s, { p: 'The Morning Wicket', h: `${C.person(s, t[0]).n} sold for ${T.money(t[2])}`, b: [`${IPL[t[1]].n} paid the highest price of the auction.`] }); return null } startAuction(s); s.auc.y = s.y; if (kind(s.my) !== 'ipl') { skip(s); return null } return 'auction' },
  review(s) { review(s); return 'review' },
}
/** Everybody who could be named, before you name the squad. */
export const squadPool = (s, k) => { const f = COMP[k].f; if (s.my === 'n0') { const n = { bat: 18, wk: 8, ar: 12, pace: 14, spin: 10 }; return rank(s.sen.flat().filter(p => !C.out(s, p) && can(p, f)), f).filter(p => n[GROUP[p.r]]-- > 0) } const l = C.squad(s, s.my); return rank(s.my[0] === 's' ? [...l, ...s.u23.filter(p => !C.out(s, p))] : s.my[0] === 'o' ? l.filter(p => can(p, f)) : l, f) }
export const squadWrong = ids => ids.length !== 16 ? `You have ${ids.length} of 16.` : null
export function nameSquad(s) { const q = s.sel, k = q.c, before = new Set(Object.entries(s.pick).filter(([c]) => COMP[c].f === COMP[k].f).at(-1)?.[1] || []), P = q.ids.map(i => C.person(s, i)); s.pick[k] = q.ids; s.sel = null; const e = s.ev.find(x => x.t === 'squad' && x.c === k); if (e) e.z = 1; const out = squadPool(s, k).filter(p => !q.ids.includes(p.id))[0]; news(s, { p: 'The Morning Wicket', h: `${tn(s, s.my)} name squad for the ${name(s, k)}`, b: [`In the squad: ${P.slice(0, 6).map(p => p.n).join(', ')} and ${P.length - 6} others.`, before.size ? `New since the last squad: ${P.filter(p => !before.has(p.id)).map(p => p.n).join(', ') || 'nobody'}.` : '', out ? `${out.n} was the best player left out.` : ''].filter(Boolean) }) }
// ── The end of the year, and other jobs ──
/** How good a name a side asks for in a manager. */
export const wants = (s, key) => { const i = +key.slice(1); return key[0] === 'f' ? 62 : key[0] === 'b' ? 52 : key === 'n0' ? 82 : key[0] === 'o' ? Math.round(NAT[i][2] - 6) : key[0] === 's' ? Math.round(STATES[i].q - 12) : 20 }
function review(s) { const out = s.trust < 22, L = Object.entries(s.fin).filter(([k]) => COMP[k].tm !== 'n').map(([k, v]) => ({ n: name(s, k), want: s.want[k]?.t, ...v })), S_ = Object.entries(s.fin).filter(([k]) => COMP[k].tm === 'n'), jobs = []; for (const key of allJobs()) if (key !== s.my && (key[0] !== 'b' || s.bb) && wants(s, key) <= s.me.rep && R(s) < (key[0] === 's' ? .12 : .3)) jobs.push(key); if (out) { if (!jobs.length) jobs.push('s' + any_(s, HOMES.filter(t => t.q < 58 && 's' + t.id !== s.my)).id); s.me.rep = clamp(s.me.rep - 6, 5, 99) } s.review = { y: s.y, out, L, won: S_.filter(([, v]) => v.won).length, series: S_.length, jobs: jobs.sort((a, b) => wants(s, b) - wants(s, a)).slice(0, 5) } }
const any_ = (s, l) => l[Math.floor(R(s) * l.length)]
export const allJobs = () => [...IPL.map((_, i) => 'f' + i), 'n0', ...NAT.map((_, i) => 'o' + i), ...BBL.map((_, i) => 'b' + i), ...HOMES.map(t => 's' + t.id), ...HOMES.map(t => 'j' + t.id)]
export function nextYear(s, job) { const f = s.review; if (f.out && !job) return 'You need a new job.'; ageAll(s); for (const k in s.nt) s.nt[k] = older(s, s.nt[k], k); s.fr = s.fr.map(l => l.filter(i => C.person(s, i))); if (s.bb) bbYear(s); const live = new Set(s.fr.flat()); for (const i in s.con) if (!live.has(+i)) delete s.con[i]; s.past.unshift({ y: s.y, my: s.my, won: (s.me.cups || []).filter(c => c.y === s.y).length }); s.me.a++; s.y++; s.review = null; s.auc = null; s.cards = []; s.d = 0; if (job) take(s, job); s.trust = job ? 60 : clamp(s.trust * .6 + 26, 0, 100); s.warned = 0; s.xi = {}; year(s); return null }
function older(s, l, key) { for (const p of l) { p.a++; const d = p.a <= 23 ? 2.2 : p.a <= 27 ? .9 : p.a <= 31 ? -.2 : p.a <= 34 ? -1.8 : -3.5, k = d + (R(s) - .5) * 3; if (p.b >= p.w - 6) p.b = Math.round(clamp(p.b + k, 5, 96)); if (p.w >= p.b - 6) p.w = Math.round(clamp(p.w + k, 3, 96)); p.f = 0; p.inj = 0 } const L = l.filter(p => p.a < 36 || R(s) > .4); if (L.length < 34) { const N = natSide(mix(s.seed + s.y * 13), key, +key.slice(1), make, shape, 40).filter(p => !L.some(q => q.n === p.n)); while (L.length < 34 && N.length) { const p = N.pop(); L.push({ ...p, a: ri(s, 19, 23), id: s.nid++ }) } } return L }
export { BBL, C, S, T, GN, SQ, XI, STATES, HOMES, IPL, NAT, COMP, GROUP }
