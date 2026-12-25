// The career itself: a year of days, what falls on them, who gets picked, and what your choices change.
// Nothing here is written in advance. Results, form, selection and your own answers decide what comes next.
import { STATES, HOMES, IPL, namesIn } from './places.js'
import * as S from './sim.js'
import * as C from './comps.js'
import { R, mix, hash, gauss, pick, make, shape, clubNames, choose, look, good, heroB, heroW, heroMain, clamp, rank, queue, GROUP, GN, SQ, XI, SKILL, nameOf } from './people.js'
import { ASK, seek } from './asks.js'
import { exact, overall, raise, reach, earn, helped, gym, snap } from './shop.js'
import { moveTrial, decide, join } from './move.js'
import * as T from './words.js'
const { COMP, md, tn, fmtD } = C
export const chance = (s, p) => R(s) < p, ri = (s, a, b) => a + Math.floor(R(s) * (b - a + 1)), any = (s, a) => a[Math.floor(R(s) * a.length)], r_ = s => () => R(s)
export const bats = h => !['pace-bowler', 'spin-bowler'].includes(h.r), bowls = h => ['pace-bowler', 'spin-bowler', 'all-rounder'].includes(h.r)
const AIM_SK = { opener: ['def', 'str', 'pow'], 'middle-order': ['str', 'pow', 'def'], 'wicket-keeper': ['str', 'def', 'pow'], 'all-rounder': ['str', 'ctl', 'pow', 'bite', 'def', 'tricks'], 'pace-bowler': ['ctl', 'bite', 'tricks'], 'spin-bowler': ['bite', 'ctl', 'tricks'] }
export const mainSkills = h => AIM_SK[h.r]
export const today = s => s.y * 400 + s.d
// ── Starting out ──
export function newLife(p, st, di, seed = Date.now() | 0) {
  const s = { v: 2, id: 'l' + Date.now().toString(36), seed, rs: seed, y: 2026, d: 0, sv: 0, st, di, club: 0, label: p.name, face: p, nid: 1, comps: {}, ev: [], inbox: [], press: [], log: [], fl: {}, sen: [], u19: [], u23: [], mates: [], os: [], fr: [], past: [], cards: [], trip: null, ask: null }
  const r = r_(s), bt = !['pace-bowler', 'spin-bowler'].includes(p.role), bw = ['pace-bowler', 'spin-bowler', 'all-rounder'].includes(p.role), q = 40 + (STATES[st].q - 60) * .12, v = k => Math.round((q + k + gauss(r) * 4) * 10) / 10
  s.h = { id: 'hero', n: p.name, r: p.role, a: 17, sk: { def: v(bt ? 0 : -24), str: v(bt ? 1 : -24), pow: v(bt ? -2 : -20), ctl: v(bw ? 0 : -28), bite: v(bw ? 1 : -28), tricks: v(bw ? -4 : -30), fit: v(2), fld: v(2) }, pot: Math.round(clamp(73 + gauss(r) * 9, 58, 88)), f: 0, cred: 0, fat: 10, inj: 0, plan: { k: AIM_SK[p.role][0], load: 1 }, with: {}, rec: {}, last: [], known: 0, sen: 0, coins: 300, own: [], done_: [] }
  if (p.role === 'all-rounder') for (const k of ['def', 'str', 'pow', 'ctl', 'bite', 'tricks']) s.h.sk[k] -= 4
  world(s); s.clubs = clubNames(r, st, di); s.club = ri(s, 2, 5); s.mates = squadOf(s, 13, C.clubQ(STATES[st].q), namesIn(st, di), [17, 37]); s.cap = s.mates.reduce((a, b) => a.a >= 24 && look(a, 'od') > look(b, 'od') ? a : b).id
  year(s); return s
}
const nid = s => s.nid++
export const squadOf = (s, n, q, names, age) => { const r = r_(s), used = names === STATES[s.st].names || n === 13 ? C.known(s) : new Set(); return Array.from({ length: n }, (_, i) => make(r, { id: nid(s), names, q, role: shape(i), age: ri(s, ...age), used })) }
const local = (s, p, di) => { p.dis = di; const k = namesIn(s.st, di); if (k !== STATES[s.st].names) p.n = nameOf(r_(s), k, C.known(s)); return p }
export function world(s) {
  const A = arrive(s, nid), r = r_(s); s.real = 1; s.os = A.os; s.fr = A.fr; s.bought = A.bought; s.bb = A.bb
  STATES.forEach((q, i) => { const l = s.sen[i] = A.sen[i] || [], used = new Set(A.names); for (let g; (g = short(l)[0]) || l.length < 17;) l.push(make(r, { id: nid(s), names: q.names, q: q.q, role: roleOf(s, g || wantRole(l)), age: ri(s, 20, 33), used })) }); s.sv++
  const t = STATES[s.st]; s.u23 = squadOf(s, 20, C.u23Q(t.q), t.names, [19, 22]); s.u19 = squadOf(s, 22, C.youthQ(t.q), t.names, [16, 18]); [...s.u23, ...s.u19].forEach((p, i) => local(s, p, i % 4))
  s.sv++
}
import { OSN, NAT } from './abroad.js'
import { arrive, short } from './folk.js'
function overseas(s, n) { const r = r_(s); if (s.real) { NAT.forEach(([nat, , q], i) => { const l = s.os.filter(p => p.os === nat && p.no !== 'x'), used = new Set(l.map(p => p.n)), [, f, z] = OSN[i]; for (let g; (g = short(l)[0]) || l.length < 24;) { const p = make(r, { id: nid(s), names: 'hindi', q: q + 1, role: roleOf(s, g || wantRole(l)), age: ri(s, 19, 23) }); do p.n = `${pick(r, f)} ${pick(r, z)}`; while (used.has(p.n)); used.add(p.n); p.os = nat; l.push(p); s.os.push(p) } }); return }
  const used = new Set(s.os.map(p => p.n)); while (s.os.length < n) { const [nat, f, l] = OSN[Math.floor(R(s) * OSN.length)], p = make(r, { id: nid(s), names: 'hindi', q: 74, role: shape(s.os.length), age: ri(s, 22, 34) }); do p.n = `${pick(r, f)} ${pick(r, l)}`; while (used.has(p.n)); used.add(p.n); p.os = nat; s.os.push(p) } }
// ── The year ──
export function year(s) {
  const h = s.h, y = s.y; s.comps = {}; s.lists = {}; s.fl = {}; s.trial = null; h.with = {}; h.yr = {}; h.done = []; h.a0 = h.a; s.sv++
  s.tl = teamsOf(s); C.build(s, 'club'); C.build(s, 'shield'); C.build(s, 'summer'); C.build(s, 'dist'); C.build(s, 'league'); for (const k of ['mankad', 'cooch', 'ck', 'ranji', 'smat', 'vht', 'ipl']) C.build(s, k)
  h.with.club = h.with.shield = h.with.summer = 'c' + s.club
  const E = (m, d, t, x) => s.ev.push({ d: md(y, m, d), t, ...x }); s.ev = []
  if (h.a < 23 && !(h.known >= 3 && h.a < 19) && h.known < 5) E(7, 11, 'trial'); if (h.a < 19) E(7, 15, 'dlist'); if (!h.fr && h.known < 6) E(7, 16, 'open')
  E(7, 24, 'tlist'); if (h.a < 19) { E(9, 18, 'jlist', { c: 'mankad' }); E(11, 19, 'jlist', { c: 'cooch' }) } if (h.a >= 17 && h.a < 23) { E(10, 7, 'klist', { c: 'ck' }); E(1, 15, 'klist', { c: 'ck', again: 1 }) }
  E(10, 5, 'slist', { c: 'ranji' }); E(11, 9, 'slist', { c: 'smat' }); E(12, 9, 'slist', { c: 'vht' }); E(1, 11, 'slist', { c: 'ranji', again: 1 })
  for (const k of Object.keys(COMP)) if (COMP[k].tm === 'n') E(...C.back(COMP[k].on[0], 9), 'india', { c: k }); E(11, 16, 'keep'); E(11, 21, 'register'); E(12, 16, 'auction'); E(5, 31, 'review'); s.ev.sort((a, b) => a.d - b.d); return s
}
const teamsOf = s => { const t = STATES[s.st], r = mix(hash(`${s.seed}tl${s.st}`)), W = ['Strikers', 'Riders', 'Warriors', 'Falcons', 'Rangers', 'Chargers', 'Panthers', 'Mariners'], L = [...t.d, t.n, t.n + ' City'].slice(0, 6); return L.map(d => `${d.replace(/^(South|East|West|North) (Delhi|Goa)$/, '$1 $2')} ${W.splice(Math.floor(r() * W.length), 1)[0]}`) }
// ── Your own matches ──
/** Everything you are due to play, highest cricket first when two clash. */
export function fixtures(s, from = s.d) {
  const h = s.h, all = []; for (const [k, key] of Object.entries(h.with)) { const c = s.comps[k]; if (!c || !key) continue; const D = COMP[k]; for (const r of C.allRounds(c)) { if (r.d < from) continue; const i = r.M.findIndex(m => m.includes(key)); if (i < 0 || r.M[i][2] || r.d < (h.busy || 0)) continue; const m = r.M[i], ko = c.ko.includes(r); all.push({ c: k, r, i, d: r.d, days: ko && D.koDays || D.days, lv: D.lv, key, opp: m[0] === key ? m[1] : m[0], home: m[0] === key, ko: ko ? r.n : null }) } }
  all.sort((a, b) => b.lv - a.lv || a.d - b.d); const got = []; for (const x of all) if (!got.some(g => x.d < g.d + g.days && g.d < x.d + x.days) && !inCamp(s, x)) got.push(x); return got.sort((a, b) => a.d - b.d)
}
/** With a squad that is travelling, you do not pop home for a club match in between. */
const inCamp = (s, x) => (s.h.away || []).some(a => a[2] > x.lv && x.d >= a[0] && x.d <= a[1])
export const hurt = (s, d = s.d) => s.h.inj > s.y * 400 + d
export const next = s => fixtures(s)[0]
const post = (s, from, sub, text) => { s.inbox.unshift({ id: nid(s), y: s.y, d: s.d, from, sub, text }); s.inbox.length = Math.min(s.inbox.length, 40) }
const news = (s, a) => { if (!a) return; s.press.unshift({ id: nid(s), y: s.y, d: s.d, ...a }); s.press.length = Math.min(s.press.length, 40) }
const note = (s, t, k = '') => { s.trip?.items.push({ d: s.d, t, k }) }
const first = (s, k, t) => { if (s.log.some(x => x.k === k)) return false; s.log.push({ k, y: s.y, d: s.d, t }); return true }
export { post, news, note, first }
// ── Time ──
/** Go forward to a day. It stops early only when something is really yours to see or decide. how: 'mine' stops at every match you play, 'big' only at the big ones. */
export function go(s, to, how = 'big') {
  s.trip = { from: s.d, y: s.y, items: [], M: [], was: snap(s.h) }; s.stop = null; s.seen = 0; let guard = 0
  while (guard++ < 500) {
    if (s.ask) return halt(s, 'ask')
    if (s.joins && s.joins.d <= s.d + 2) { join(s, s.joins.key); note(s, `You are a ${s.clubs[s.club]} player now.`, 'pick') }
    const e = s.ev.find(x => !x.z && x.d <= s.d); if (e) { e.z = 1; const w = EV[e.t]?.(s, e); if (w) return halt(s, w); continue }
    const m = next(s); if (m && m.d === s.d && !hurt(s)) { const X = lineup(s, m); if (X.in && s.d > s.trip.from && (how === 'mine' || s.d >= to || big(s, m))) return halt(s, 'match'); quick(s, m); if (s.ask) continue }
    rest(s); if (s.d >= to) return halt(s, null)
    s.d++; if (C.wday(s, s.d) === 1) week(s); if (hurt(s, s.d - 1) && !hurt(s)) { note(s, 'You are fit again.', 'fit'); return halt(s, 'fit') }
  }
  return halt(s, null)
}
const halt = (s, w) => { s.stop = w; if (s.trip) { s.trip.to = s.d; s.trip.why = w; s.trip.now = snap(s.h) } return w }
/** A match you would hate to miss. */
export const big = (s, m) => !!m.ko || !s.h.done.includes(m.c) && !s.log.some(x => x.k === 'deb:' + COMP[m.c].lv) || (s.h.near && s.h.near === m.c)
/** The other matches of the day, yours too if you are not in it. */
function rest(s) {
  for (const c of Object.values(s.comps)) { if (c.done) continue; for (const r of C.allRounds(c)) if (r.d === s.d) r.M.forEach((m, i) => { if (m[2]) return; if (wet(s, c)) return C.rainOff(c, r, i); const S2 = C.setup(s, c, m), g = S.run(C.begin(s, c, S2, r_(s), c.ko.includes(r)), r_(s)); C.enter(s, c, r, i, g) }); C.advance(s, c); if (c.ko.length ? c.ko.every(k => k.M?.every(m => m[2])) : c.rounds.every(r => r.M.every(m => m[2]))) over(s, c) }
}
const wet = (s, c) => { const D = COMP[c.k]; if (D.days > 1 || D.lv > 3) return R(s) < .015; const t = STATES[s.st].rain, m = C.dateOf(s, s.d).getUTCMonth() + 1, p = t === 'm' ? { 6: .1, 7: .2, 8: .18, 9: .1 }[m] : t === 'n' ? { 10: .15, 11: .2, 12: .1, 6: .06, 7: .06 }[m] : { 7: .1, 8: .08, 1: .1 }[m]; return R(s) < (p || .015) }
function over(s, c) {
  C.close(c); const D = COMP[c.k], h = s.h, me = h.with[c.k], N = compN(s, c.k), won = !!c.win && c.win === me && me, P = c.P.hero
  if (P && D.lv > 1 || won) { note(s, won ? `${tn(s, me)} won the ${N}.` : c.win ? `The ${N} is over. ${tn(s, c.win)} won it.` : `The ${N} ended level.`, won ? 'win' : ''); if (won) { (h.cups ||= []).push({ y: s.y, n: N, t: tn(s, me) }); first(s, `cup:${c.k}:${s.y}`, `Won the ${N} with ${tn(s, me)}`) } }
  if (c.win && (D.lv >= 7 || (D.lv > 1 && P) || won)) news(s, T.cupNews(s, c, N, won)); if (D.tm !== 'c') { delete h.with[c.k]; camp(s) }
  if (me && D.lv > 1 && P) h.done.push(c.k)
}
export const compN = (s, k) => k === 'league' ? `${STATES[s.st].n} T20 League` : k === 'club' ? `${STATES[s.st].d[s.di]} District League` : COMP[k].tm === 'n' ? C.tour(s, k) : COMP[k].n
// ── Matches ──
/** The eleven your captain would send out, and where you stand in it. */
/** Nothing left to play for: captains give the youngsters a match. */
const dead = (s, m) => { const c = s.comps[m.c], g = C.groupOf(c, m.key); if (m.ko || COMP[m.c].lv < 4 || c.rounds.filter(r => !r.M[0][2]).length > 2) return false; return C.table(c, g).findIndex(t => t.k === m.key) > 2 }
export function lineup(s, m) { const f = COMP[m.c].f, l = C.squad(s, m.key).filter(p => p.id !== 'hero'); const h = s.h, was = h.up; h.inc = (h.inXI?.[m.key] ? 1.2 : 0) + (dead(s, m) ? 5 : 0); const L = [...l, h], xi = C.eleven(s, m.key, f, h), q = queue(L, h, f); h.up = was; return { in: xi.some(p => p.id === 'hero'), q, xi, f } }
const you = (s, m) => { const X = lineup(s, m); return X.in ? { k: m.key } : null }
/** Set the match up without playing it, and look for the moment that would be yours. */
export function prepare(s, m = next(s), want) {
  const c = s.comps[m.c], M = m.r.M[m.i], S2 = C.setup(s, c, M, { k: m.key }), h = s.h, W0 = want || (h.r === 'all-rounder' ? null : bats(h) ? ['chase', 'survive'] : ['defend', 'hunt']); let W = W0, best = null; const N = h.r === 'opener' && !want && R(s) < .35 ? 0 : 420
  for (let i = 0; i < N + 4; i++) { if (i === N && W) W = ['new']; const r = mix(s.seed + s.y * 977 + s.d * 131 + i * 7919), g = C.begin(s, c, S2, r, !!m.ko); let mo = null; S.run(g, r, x => (mo = S.moment(x, 'hero', W))); if (!mo) continue; const b = g.S.findIndex(x => x.k === m.key), I = S.cur(g), mine_ = I.t === b ? I.bat[g.S[b].xi.findIndex(p => p.id === 'hero')] : null; best = { g, mo, r: s.seed + i, at: mine_ ? [mine_[0], mine_[1]] : null }; break }
  if (!best) return null; const g = best.g, b = g.S.findIndex(x => x.k === m.key); return s.play = { c: m.c, d: m.d, key: m.key, opp: m.opp, i: m.i, ko: m.ko, g, mo: best.mo, at: best.at, b, no: hard(s, m, S2) }
}
const avg = l => l.reduce((a, b) => a + b, 0) / l.length, power = x => avg(x.xi.map(p => p.b).sort((a, b) => b - a).slice(0, 7)) + avg(x.xi.map(p => p.w).sort((a, b) => b - a).slice(0, 5))
const hard = (s, m, S2) => { const M = m.r.M[m.i], u = M[0] === m.key ? 0 : 1; return Math.round(clamp(C.LV[COMP[m.c].lv] + (m.ko ? 1 : 0) + (power(S2[1 - u].sd) - power(S2[u].sd)) * .09, 1, 16)) }
const find = (s, P) => { const c = s.comps[P.c], r = C.allRounds(c).find(x => x.d === P.d && x.M[P.i]?.includes(P.key)); return { c: P.c, r, i: P.i, d: P.d, key: P.key, opp: P.opp, ko: P.ko, days: P.ko && COMP[P.c].koDays || COMP[P.c].days, lv: COMP[P.c].lv } }
/** You played your moment. The rest of the match goes on from exactly there. */
export function played(s, o) { const P = s.play, m = find(s, P), r = r_(s); S.apply(P.g, 'hero', P.mo, o, r); S.run(P.g, r); s.play = null; return settle(s, m, P.g, { mo: P.mo, won: !!o.won }) }
/** Let the match play itself. */
export function quick(s, m = next(s)) {
  const c = s.comps[m.c], M = m.r.M[m.i]; if (!s.fl.go && m.c === 'club') s.fl.go = 1; else if (wet(s, c)) { C.rainOff(c, m.r, m.i); note(s, T.rain(s, m), 'rain'); s.skip = s.d; return { rain: 1 } }
  const X = lineup(s, m), S2 = C.setup(s, c, M, X.in ? { k: m.key } : null), r = r_(s); return settle(s, m, S.run(C.begin(s, c, S2, r, !!m.ko), r), { X })
}
function settle(s, m, g, { X, mo, won } = {}) {
  const c = s.comps[m.c], h = s.h, D = COMP[m.c], b = g.S.findIndex(x => x.k === m.key), L = S.lines(g), x = L.hero, in_ = g.S[b].xi.some(p => p.id === 'hero'), was = lineBefore(s, m), was_ = snap(h); s.skip = s.d; const res = C.enter(s, c, m.r, m.i, g), w = res.w === m.key, draw = !res.w; (h.inXI ||= {})[m.key] = in_
  const card = T.card(s, m, g, res); card.in = in_
  if (in_) {
    const k = C.mark(x, D.f, h.r, w); card.mark = k; const f0 = h.f; h.f = clamp(h.f * .8 + (k - 5) * .55, -5, 5); h.cred = clamp((h.cred || 0) * .97 + (k - 5.3) * .24 * (.7 + D.lv * .1), -4, 4.5); record(s, D, x, k); tire(s, D); learn(s, D, x, g, b)
    if (first(s, 'deb:' + D.lv, T.debut(s, m, x)) && D.lv > 1) { note(s, `Your first match for ${tn(s, m.key)}.`, 'deb'); news(s, D.lv >= 4 && T.debutNews(s, m, x, res)) } if (D.lv >= 7) { h.sen++; h.known = Math.max(h.known, 7) } if (m.lv === 9) h.known = 9
    for (const q of x?.inn || []) if (q[0] >= 100 && first(s, 'ton:' + D.lv, `First hundred in ${D.lv === 1 ? 'club cricket' : D.s}: ${q[0]}${q[1] ? ' not out' : ''} against ${tn(s, m.opp)}`)) card.first = 'Your first hundred at this level.'
    for (const q of x?.bw || []) if (q[0] >= 5 && first(s, 'five:' + D.lv, `First five wickets in ${D.lv === 1 ? 'club cricket' : D.s}: ${q[0]} for ${q[1]} against ${tn(s, m.opp)}`)) card.first = 'Your first five wickets at this level.'
    h.last.unshift({ t: T.fig(x, h.r), k: Math.round(k * 10) / 10, c: m.c, o: tn(s, m.opp), y: s.y, d: s.d }); h.last.length = Math.min(h.last.length, 12); if (D.lv >= 2 && k >= 8.3) news(s, T.featNews(s, m, x, res))
    s.trip?.M.push(card)
  } else { note(s, T.bench(s, m, X || lineup(s, m), res), 'bench') }
  const pay = earn(D.lv, x, w, in_), got = pay.reduce((a, q) => a + q[1], 0); h.coins += got; const M_ = reach(s), wasOv = was_.ov; M_.forEach(q => note(s, `${q.n}: +${q.up} ${q.k === 'bat' ? 'batting' : q.k === 'bowl' ? 'bowling' : 'fielding'} and ${q.c.toLocaleString('en-IN')} coins.`, 'win')); card.up = { was: was_, now: snap(h), pay, coins: got, miles: M_.map(q => ({ n: q.n, k: q.k, up: q.up, c: q.c })) }; if (Math.floor(card.up.now.ov) > Math.floor(wasOv)) note(s, `Your overall went up to ${overall(h)}.`, 'win')
  if (hurt(s)) card.hurt = T.hurt(s); s.cards.unshift(card); s.cards.length = Math.min(s.cards.length, 14); h.busy = s.d + m.days; rest(s); seek(s, { m, x, card, w, draw }); card.now = lineBefore(s, m); card.was = was; return card
}
const lineBefore = (s, m) => { const q = lineup(s, m).q; return { at: q.at, of: q.of, g: q.g } }
const rk = f => f === 'od40' ? 'od' : f
function record(s, D, x, k) { const h = s.h; for (const o of [h.rec[D.lv] ||= {}, h.yr[D.lv] ||= {}]) { const q = o[rk(D.f)] ||= { m: 0, I: 0, o: 0, r: 0, b: 0, h: 0, f: 0, t: 0, w: 0, c: 0, d: 0, bb: [0, 0], k: 0 }; q.m++; q.k += k; if (!x) continue; q.I += x.I; q.o += x.o; q.r += x.r; q.b += x.b; q.w += x.w; q.ct = (q.ct || 0) + (x.ct || 0); q.c += x.c; q.d += x.d; for (const n of x.inn) { q.h = Math.max(q.h, n[0]); n[0] >= 100 ? q.t++ : n[0] >= 50 && q.f++ } for (const b of x.bw || []) if (b[0] > q.bb[0] || (b[0] === q.bb[0] && b[0] && b[1] < q.bb[1])) q.bb = [b[0], b[1]] } }
// ── Body and craft ──
function tire(s, D) { const h = s.h; h.fat = clamp(h.fat + (D.f === 'fc' ? 26 : D.f === 't20' ? 9 : 13) * (h.r === 'pace-bowler' ? 1.3 : 1) * (1.25 - h.sk.fit / 200) * (gym(s) ? .67 : 1), 0, 100); if (s.fl.go && R(s) < .004 + Math.max(0, h.fat - 50) * .0012) { const wk = R(s) < .6 ? ri(s, 1, 2) : R(s) < .8 ? ri(s, 3, 5) : ri(s, 7, 12); injure(s, wk) } }
export function injure(s, wk, what) { const h = s.h; h.injN = what || any(s, h.r === 'pace-bowler' ? ['a sore back', 'a side strain', 'a tight hamstring', 'shin pain'] : ['a tight hamstring', 'a split finger', 'a sore shoulder', 'a twisted ankle']); h.inj = s.y * 400 + Math.min(364, s.d + wk * 7); note(s, `You picked up ${h.injN}. About ${wk} week${wk > 1 ? 's' : ''} out.`, 'hurt') }
const AGE = a => a <= 18 ? 1.6 : a <= 20 ? 1.5 : a <= 23 ? 1.2 : a <= 26 ? .9 : a <= 29 ? .5 : a <= 32 ? 0 : a <= 34 ? -1.6 : -3.4
export const gap = h => clamp((h.pot - heroMain(h)) / 22, 0, 1.2)
const LOAD = [.65, 1, 1.25]
function grow(h, x) { const M = mainSkills(h), k = h.plan.k, n = M.length, tot = x * n; for (const m of M) h.sk[m] = clamp(h.sk[m] + tot * (m === k ? .5 : .5 / (n - 1)) * (M.includes(k) ? 1 : .75), 5, 97); if (!M.includes(k)) h.sk[k] = clamp(h.sk[k] + tot * .5, 5, 97) }
function week(s) {
  const h = s.h, lv = Math.max(1, ...Object.keys(h.with).filter(k => !s.comps[k]?.done).map(k => COMP[k].lv)), out = hurt(s), base = AGE(h.a) / 52
  if (!out) grow(h, base > 0 ? base * LOAD[h.plan.load] * gap(h) * (.94 + lv * .03) : base); if (h.a < 30) { h.sk.fit = Math.min(95, h.sk.fit + .05); if (h.sk.fld < 90) h.sk.fld += .03 }
  h.fat = clamp(h.fat - 17 + h.plan.load * 5, 0, 100); for (const p of [...s.sen[s.st], ...s.u23, ...s.u19]) if (!p.inj && R(s) < .006) p.inj = s.y * 400 + s.d + ri(s, 2, 8) * 7; else if (p.inj && !C.out(s, p)) p.inj = 0; seek(s, { week: 1 })
}
/** Runs raise batting, wickets raise bowling, catches raise fielding. Stronger opponents teach you more, and the first years teach you most. */
const YOUNG = a => a <= 18 ? 1 : a <= 20 ? .92 : a <= 23 ? .78 : a <= 26 ? .55 : a <= 29 ? .32 : a <= 32 ? .16 : .06
function learn(s, D, x, g, b) {
  if (!x) return; const h = s.h, lvl = avg(g.S[1 - b].xi.map(p => Math.max(p.b, p.w))), d = clamp((lvl - heroMain(h) + 12) / 16, .3, 1.3), q = YOUNG(h.a) * d * Math.min(1, Math.max(.25, gap(h) + .1)), one = D.f === 'fc' ? .7 : 1, off = k => k === 'bat' ? bats(h) ? 1 : .6 : k === 'bowl' ? bowls(h) ? 1 : .6 : 1
  if (x.r) raise(h, 'bat', x.r * .0024 * q * one * off('bat') * (helped(s, 'bat') ? 1.5 : 1)); if (x.w) raise(h, 'bowl', x.w * .05 * q * one * off('bowl') * (helped(s, 'bowl') ? 1.5 : 1)); if (x.ct) raise(h, 'field', x.ct * .06 * YOUNG(h.a) * one)
}
// ── Selection ──
/** Who gets into a squad, and exactly where you stood. */
export function pickSquad(s, key, f, extra = 0) { const h = s.h; h.inc = 0; const l = C.squad(s, key).filter(p => p.id !== 'hero'); h.inc = 0; const add = h.cred; h.cred += extra; const g0 = GROUP[h.r], sure = h.sure?.[key] === s.y; if (sure) { const o = rank(l.filter(p => GROUP[p.r] === g0), f)[SQ[g0] - 1]; if (o) h.inc = Math.max(0, C.look_(o, f) - C.look_(h, f) + .5) } const L = [...l, h], sq = choose(L, f, SQ), q = queue(L, h, f, SQ); h.cred = add; h.inc = 0; const in_ = sq.includes(h); return { in: in_, q, names: sq.map(p => ({ n: p.n, r: p.r, me: p === h })), left: in_ ? q.L[SQ[q.g]]?.n : null, ahead: q.ahead.slice(0, SQ[q.g]).map(p => p.n) } }
function listed(s, c, key, x, title) { s.lists[c] = { d: s.d, c, title, in: x.in, names: x.names, at: x.q.at, of: x.q.of, g: x.q.g, ahead: x.ahead, why: T.why(s, x, c) }; s.show = c; if (x.in) { s.h.with[c] = key; const lv = COMP[c].lv; s.h.known = Math.max(s.h.known, lv); first(s, 'pick:' + lv, `Picked for ${tn(s, key)}`); note(s, `You are in the ${tn(s, key)} squad.`, 'pick') } else note(s, `The ${title} squad came out. You are not in it.`, 'miss'); camp(s) }
/** Days you are away with a squad. */
function camp(s) { s.h.away = Object.entries(s.h.with).filter(([k]) => COMP[k].lv >= 3 && s.comps[k]).map(([k]) => { const c = s.comps[k], half = c.rounds.findIndex((r, i) => i && r.d - c.rounds[i - 1].d > 30), a = c.rounds[0].d, z = c.rounds.at(-1).d + COMP[k].days; const v = COMP[k].lv; return half > 0 ? [[a, c.rounds[half - 1].d + 4, v], [c.rounds[half].d, z, v]] : [[a, z, v]] }).flat() }
export const EV = {
  trial(s) { if (hurt(s)) { note(s, 'You were hurt on trial day and could not go.', 'miss'); return } const u = s.h.a < 19; s.trial = trialOf(s, u ? 'dist' : 'u23'); return 'trial' },
  open(s) { if (hurt(s) || s.h.with.league) return; s.ask = ASK.open.make(s); return 'ask' },
  dlist(s) {
    const h = s.h, key = 'd' + s.di, t = s.trial; let x; if (h.known >= 3) { x = pickSquad(s, key, 'od', 4) } else { if (!t || t.k !== 'dist' || t.total == null) return; x = trialList(s, key, t) } listed(s, 'dist', key, x, STATES[s.st].d[s.di]); if (x.in) { post(s, 'District association', 'You are selected', `You are in the ${STATES[s.st].d[s.di]} under-19 squad for the Inter-District Trophy. Matches are 50 overs. First match on ${fmtD(s, s.comps.dist.rounds[0].d)}.`); news(s, T.listNews(s, x)) } return 'list'
  },
  tlist(s) { const h = s.h, st = h.known >= 5 || h.sen; let x, key; if (s.trial?.k === 't20' && s.trial.total != null) { key = 't' + s.trial.team; x = trialList(s, key, s.trial) } else if (st) { key = 't' + ri(s, 0, 5); x = pickSquad(s, key, 't20', 1) } else return; listed(s, 'league', key, x, tn(s, key)); if (x.in) post(s, tn(s, key), 'Welcome', `You are in the squad for the ${compN(s, 'league')}. Scouts come to these matches. First match on ${fmtD(s, s.comps.league.rounds[0].d)}.`); return 'list' },
  jlist(s, e) { const h = s.h; if (h.with.ranji || h.with.smat || h.with.vht) return; const P = s.comps.dist.P.hero, seen = P?.m || h.sure?.['j' + s.st] === s.y || h.known >= 3 || s.comps.league.P.hero; if (!seen) return; const x = pickSquad(s, 'j' + s.st, COMP[e.c].f); listed(s, e.c, 'j' + s.st, x, `${STATES[s.st].n} Under-19`); if (x.in) { post(s, `${STATES[s.st].n} association`, 'State under-19 squad', `You are in the squad for the ${COMP[e.c].n}. ${COMP[e.c].f === 'fc' ? 'Four-day matches' : '50 overs'}, starting ${fmtD(s, s.comps[e.c].rounds[0].d)}.`); news(s, T.stateNews(s, e.c)) } return 'list' },
  klist(s, e) { const h = s.h; if (h.with.ranji && h.with.ranji) return; const c = s.comps[e.c], left = c.rounds.find(r => r.d >= s.d); if (!left) return; if (h.known < 3) return; if (h.with.cooch && h.a < 19) return; const x = pickSquad(s, 'k' + s.st, 'fc'); if (h.a < 19 && !(x.in && x.q.at <= XI[x.q.g])) return; listed(s, e.c, 'k' + s.st, x, `${STATES[s.st].n} Under-23`); if (x.in) post(s, `${STATES[s.st].n} association`, 'State under-23 squad', `You are in the squad for the ${c.n || COMP.ck.n}. Four-day matches, the last step before the senior side.`); else if (!x.in) delete h.with[e.c]; return 'list' },
  slist(s, e) {
    const h = s.h, k = 's' + s.st, near = heroMain(h, COMP[e.c].f) + h.cred > STATES[s.st].q - 5; if (h.known < 3 || (!near && !h.sen && h.sure?.[k] !== s.y) || hurt(s, s.d + 14)) { if (e.again) delete h.with[e.c]; return } const x = pickSquad(s, k, COMP[e.c].f); if (!x.in && h.known < 5 && !h.with[e.c]) return; const had = h.with[e.c]; if (!x.in) delete h.with[e.c]; listed(s, e.c, k, x, STATES[s.st].n)
    if (x.in) { for (const j of ['mankad', 'cooch', 'ck']) if (h.with[j] && clash(s, j, e.c)) delete h.with[j]; camp(s); if (!had) { const pay = s.fl.pay ? 0 : 1500; s.fl.pay = 1; h.coins += pay; post(s, `${STATES[s.st].n} selectors`, 'Senior squad', `${pay ? 'Your contract for the season pays 1,500 coins. ' : ''}You are in the ${STATES[s.st].n} squad for the ${COMP[e.c].n}.${x.left ? ` ${x.left} makes way.` : ''} Being in the fifteen does not mean you play. That is the captain's call on the day.`); news(s, T.stateNews(s, e.c)) } } return 'list'
  },
  keep(s) { return IPLs.keep(s) }, register(s) { return IPLs.register(s) }, auction(s) { return IPLs.auction(s) },
  review(s) { const h = s.h; if (!s.fl.moveAsk && s.moving == null && h.a >= 20 && h.known >= 4 && !h.yr[7] && h.fr == null) { s.fl.moveAsk = 1; const v = heroMain(h, 'od') + h.cred, L = HOMES.filter(t => t.id !== s.st && v > t.q - 3 && t.q < STATES[s.st].q).sort((a, b) => b.q - a.q); if (L.length) { s.ask = ASK.state.make(s, { st: L[0].id }); s.ev.push({ d: 364, t: 'review' }); return 'ask' } } s.review = T.review(s); return 'review' },
}
const clash = (s, a, b) => { const A = s.comps[a], B = s.comps[b]; return A.rounds.some(r => r.d >= s.d && B.rounds.some(q => Math.abs(q.d - r.d) < 5)) }
// ── Trials ──
/** Two short tests you play, plus your club form and what your coach says. No single ball decides it. */
function trialOf(s, k) {
  const h = s.h, no = k === 't20' ? 5 : k === 'u23' ? 5 : 3, A = { kind: 'chase', need: k === 't20' ? 20 : 15, balls: 12, down: 2, n: k === 't20' ? 'Score 20 off 12' : 'Score 15 off 12' }, B = { kind: 'survive', need: 0, balls: 9, down: 2, n: 'Bat 9 balls against the quicks without getting out' }, D = { kind: 'defend', need: k === 't20' ? 20 : 16, balls: 12, down: 3, n: `Give away less than ${k === 't20' ? 20 : 16} in 2 overs` }, H = { kind: 'hunt', need: 2, balls: 12, down: 2, n: 'Take 2 wickets in 2 overs' }
  const y = h.yr[1]?.od, club = y?.m ? clamp(y.k / y.m + .6, 1, 10) : 4.5, coach = clamp(5 + (h.sk.fld - 40) * .1 + (h.plan.load - 1) * .8 + (y?.m >= 4 ? .6 : 0), 2, 9); return { k, no, d: s.d, tests: h.r === 'all-rounder' ? [A, D] : bats(h) ? [A, B] : [D, H], got: [], club: r1(club), coach: r1(coach) }
}
export { trialOf }
const r1 = v => Math.round(v * 10) / 10
export function testMark(t, o) { const run = o.runs || 0, w = o.wkts || 0, n = o.balls || 1; if (t.kind === 'chase') return r1(clamp(Math.min(1, run / t.need) * 6.2 + (o.won ? 1.8 : 0) + (w ? -.8 * w : 1.4) + (o.won ? (t.balls - n) * .12 : 0), 1, 10)); if (t.kind === 'survive') return r1(clamp(n / t.balls * 5.4 + (o.won ? 2.4 : 0) + run * .16, 1, 10)); if (t.kind === 'defend') return r1(clamp((o.won ? 7 + (t.need - run) * .16 : 7 - (run - t.need + 1) * .45 - (t.balls - n) * .25) + w * .9, 1, 10)); return r1(clamp(3 + w * 2.6 + (o.won ? .8 : 0) - Math.max(0, run - 10) * .12, 1, 10)) }
export function testSim(s) { const h = s.h, t = s.trial, need = t.k === 'mv' ? (t.want - 30) / .7 : t.k === 'dist' ? 41 : t.k === 'u23' ? 50 : 52; return r1(clamp(5.4 + (heroMain(h, t.k === 't20' ? 't20' : 'od') - need) * .16 + gauss(r_(s)) * 1.7, 1, 10)) }
export function testDone(s, v) { const t = s.trial; t.got.push(v); if (t.k === 'mv') { if (t.got.length === t.tests.length) decide(s); return t.total } if (t.got.length === t.tests.length) { t.total = r1(t.got.reduce((a, b) => a + b, 0) * .3 + t.club * .25 + t.coach * .15); t.day = s.d; if (t.k === 'u23' && t.total >= 5.6) s.h.known = Math.max(s.h.known, 3); if (t.k === 'u23') post(s, `${STATES[s.st].n} association`, t.total >= 5.6 ? 'Under-23 trial' : 'Under-23 trial', t.total >= 5.6 ? 'You did well enough to be looked at when the under-23 squad is picked in October.' : 'You did not make the shortlist this year. Runs and wickets for your club still count, and there is another trial next July.') } return t.total }
function trialList(s, key, t) {
  const h = s.h, l = C.squad(s, key), g = r_(s), a = avg(l.map(p => good(p, 'od'))), L = [...l.map(p => ({ p, v: clamp(5 + (good(p, 'od') - a) * .1 + gauss(g) * 1.1, 1.5, 9.4) })), { p: h, v: t.total }].sort((x, y) => y.v - x.v), sq = [], c = { ...(t.k === 't20' ? { bat: 6, wk: 2, ar: 4, pace: 4, spin: 3 } : SQ) }; for (const x of L) if (c[GROUP[x.p.r]] > 0) { c[GROUP[x.p.r]]--; sq.push(x) }
  const G = L.filter(x => GROUP[x.p.r] === GROUP[h.r]), at = G.findIndex(x => x.p === h) + 1, of = (t.k === 't20' ? { bat: 6, wk: 2, ar: 4, pace: 4, spin: 3 } : SQ)[GROUP[h.r]], in_ = at <= of; return { in: in_, q: { at, of, g: GROUP[h.r], L: G.map(x => x.p) }, names: sq.map(x => ({ n: x.p.n, r: x.p.r, me: x.p === h, v: r1(x.v) })), ahead: G.slice(0, Math.min(of, at - 1)).map(x => x.p.n), cut: r1(G[Math.min(of, G.length) - 1]?.v || 0), total: t.total }
}
// ── The IPL ──
import { IPLs } from './ipl.js'
// ── The end of a year ──
/** 31 May to 1 June: everybody is a year older, and the squads move on. */
export function ageAll(s, t = STATES[s.st], g = r_(s)) {
  const old = p => { p.a++; const d = p.a <= 20 ? 3.4 : p.a <= 23 ? 2.2 : p.a <= 27 ? .9 : p.a <= 31 ? -.2 : p.a <= 34 ? -1.8 : -3.5, k = d + gauss(g) * 1.6; if (p.b >= p.w - 6) p.b = Math.round(clamp(p.b + k, 5, 96)); if (p.w >= p.b - 6) p.w = Math.round(clamp(p.w + k, 3, 96)); p.f = 0; p.inj = 0; if (p.no === 'x' && p.a < 30) delete p.no }
  const gone = new Set(); for (const p of [...s.sen.flat(), ...s.u19, ...s.u23, ...s.mates, ...s.os]) { old(p); if (p.a > 35 && R(s) < .3 + (p.a - 35) * .2) gone.add(p.id) }
  s.sen = s.sen.map((l, i) => { const q = STATES[i], keep = rank(l.filter(p => !gone.has(p.id)), 'od'), in_ = new Set(s.fr.flat()), cut = !s.real ? keep.length >= 16 ? keep.slice(0, 15) : keep : keep.filter((p, k) => k < Math.max(15, keep.length - 2) || in_.has(p.id)), up = []; if (i === s.st) while (cut.length + up.length < 17 && s.u23.length) { const w = wantRole(cut.concat(up)), k = s.u23.findIndex(p => GROUP[p.r] === w && p.a > 20), p = k < 0 ? make(g, { id: nid(s), names: q.names, q: q.q - 2, role: roleOf(s, w), age: 22, used: C.known(s) }) : s.u23.splice(k, 1)[0]; up.push(p) } const used = new Set([...cut.map(p => p.n), ...(i === s.st ? C.known(s) : [])]); while (cut.length + up.length < 17) up.push(make(g, { id: nid(s), names: q.names, q: q.q - 1, role: roleOf(s, wantRole(cut.concat(up))), age: ri(s, 20, 24), used })); return [...cut, ...up] })
  s.u23 = s.u23.filter(p => p.a < 23); s.u23.push(...s.u19.filter(p => p.a >= 19)); s.u19 = s.u19.filter(p => p.a < 19); const used = C.known(s), fill = (l, n, q, age, club) => { rank(l, 'od'); while (l.length > n) l.splice(l.indexOf(rank(l, 'od').at(-1)), 1); while (l.length < n) l.push(club ? make(g, { id: nid(s), names: namesIn(s.st, s.di), q, role: roleOf(s, wantRole(l)), age: ri(s, ...age), used }) : local(s, make(g, { id: nid(s), names: t.names, q, role: roleOf(s, wantRole(l)), age: ri(s, ...age), used }), ri(s, 0, 3))) }
  fill(s.u23, 20, C.u23Q(t.q), [19, 21]); fill(s.u19, 22, C.youthQ(t.q), [16, 17]); s.mates = s.mates.filter(p => !gone.has(p.id) && R(s) > .08); fill(s.mates, 13, C.clubQ(t.q), [17, 30], 1); s.os = s.os.filter(p => !gone.has(p.id)); overseas(s, 80); s.sv++; const all = new Set([...s.sen.flat(), ...s.os].map(p => p.id)); s.fr = s.fr.map(l => l.filter(i => all.has(i))); if (s.h) IPLs.top(s)
}
export function nextYear(s) {
  const h = s.h, g = r_(s), was_mv = s.moving != null; if (s.moving != null) { const L_ = clubNames(g, s.moving, 0); s.st = s.moving; s.di = 0; s.moving = null; s.u19 = []; s.u23 = []; s.mates = []; s.clubs = L_; s.club = 3; h.capt = null; first(s, 'move:' + s.st, `Moved to ${STATES[s.st].n}`); s.sv++ } const t = STATES[s.st]; s.past.unshift({ y: s.y, a: h.a, yr: h.yr, lv: Math.max(1, ...Object.keys(h.yr).map(Number)), cups: (h.cups || []).filter(c => c.y === s.y).length }); s.past.length = Math.min(s.past.length, 25)
  ageAll(s, t, g)
  h.a++; h.f *= .4; h.cred *= .6; h.fat = 0; h.inXI = {}; s.y++; s.d = 0; h.busy = 0; s.req = null; s.looked = null; h.up = 0; if (h.inj) h.inj = 0; s.review = null; s.cards = []; const jn = s.joins; s.joins = null; if (jn && !was_mv) join(s, jn.key); return year(s)
}
export const wantRole = l => { const c = { bat: 0, wk: 0, ar: 0, pace: 0, spin: 0 }; l.forEach(p => c[GROUP[p.r]]++); const W = { bat: 6, wk: 2, ar: 3, pace: 4, spin: 3 }; return Object.keys(W).sort((a, b) => c[a] / W[a] - c[b] / W[b])[0] }
export const roleOf = (s, g) => g === 'bat' ? any(s, ['opener', 'middle-order']) : { wk: 'wicket-keeper', ar: 'all-rounder', pace: 'pace-bowler', spin: 'spin-bowler' }[g]
export { HOMES, nid, overall, exact }
/** India's selectors sit down before every series. They look at how good you are and how you have been playing. Nobody tells you anything until you are in. */
EV.india = (s, e) => {
  const h = s.h, D = COMP[e.c]; if (h.known < 7 || h.sen < 5 || hurt(s, s.d + 8)) return; const seen = Object.entries(h.yr).some(([l, f]) => +l >= 7) || s.past[0]?.lv >= 7; if (!seen) return
  const add = h.cred; h.cred = clamp(h.cred, -4, 2); const x = pickSquad(s, 'n0', D.f, h.f > 0 ? 0 : -1.5); h.cred = add; if (overall(h) + h.f * .6 < 85) x.in = false; if (!x.in) x.names = x.names.filter(n => !n.me); const N = C.tour(s, e.c), day = fmtD(s, md(...at_(s, D.on[0])), { day: 'numeric', month: 'long' })
  if (!x.in) { const drop = h.ind && s.y * 400 + s.d - h.ind < 300; if (drop) h.ind = 0; news(s, { p: 'The Morning Wicket', h: drop ? `${h.n.split(' ').at(-1)} left out for the ${N}` : `India name squad for the ${N}`, b: [`The first match is on ${day}. In the squad: ${x.names.slice(0, 6).map(n => n.n).join(', ')} and ${x.names.length - 6} others.`] }); return }
  C.build(s, e.c); h.with[e.c] = 'n0'; const new_ = first(s, 'pick:10', 'Called up by India'); h.ind = s.y * 400 + s.d; h.known = 10; if (new_) h.coins += 5000; camp(s); note(s, `You are in the India squad for the ${N}.`, 'pick')
  s.call = { n: N, day, new: new_, names: x.names, d: s.d }; news(s, { p: 'The Morning Wicket', h: new_ ? `India call up ${h.n.split(' ').at(-1)}` : `${h.n.split(' ').at(-1)} in India squad for the ${N}`, b: [`${h.n}, ${h.a}, of ${STATES[s.st].n}, is in the squad for the ${N}, which start on ${day}.`, h.last[0] ? `Recent scores: ${h.last.slice(0, 5).map(l => l.t).join(', ')}.` : ''].filter(Boolean) }); post(s, 'India selectors', new_ ? 'You are in the India squad' : 'India squad', `You are picked for the ${N}. First match on ${day}.${new_ ? ' Your first India contract pays 5,000 coins.' : ''}`); return 'call'
}
const at_ = (s, [m, d]) => [s.y, m, d]
EV.otrial = s => { if (hurt(s)) { note(s, 'You were hurt on the day of the open nets.', 'miss'); return } s.trial = trialOf(s, 't20'); s.trial.team = ri(s, 0, 5); return 'trial' }
EV.mtrial = (s, e) => moveTrial(s, e)
EV.ftrial = s => { if (hurt(s) || !s.h.reg) return; s.trial = trialOf(s, 't20'); s.trial.fr = s.h.reg.f; return 'trial' }
export { heroB, heroW, heroMain, choose, good, C, S, T, IPL, STATES, XI, SQ, GN, GROUP, SKILL }
/** The shirt you wear today: the highest side whose season is on, or your club. */
export function wearing(s) { let best = 'c' + s.club, lv = 0; for (const [k, key] of Object.entries(s.h.with)) { const c = s.comps[k]; if (!c || !key || c.done || COMP[k].lv <= lv || COMP[k].lv === 1) continue; if (s.d >= c.rounds[0].d - 12) { best = key; lv = COMP[k].lv } } return best }
/** Dates worth a mark on the calendar, only the ones that concern you now. */
export function dates(s) {
  const h = s.h, N = { trial: h.a < 19 ? 'District trial' : 'State under-23 trial', otrial: 'Open nets for the T20 league', ftrial: 'IPL side trial', mtrial: s.req && `Trial with ${tn(s, s.req.key)}`, review: 'End of the year' }, out = []; for (const e of s.ev) { if (e.z) continue; let n = N[e.t]; if (e.t === 'dlist' && (h.known >= 3 || h.a < 19)) n = 'District squad named'; if (e.t === 'tlist' && (h.known >= 5 || s.trial?.k === 't20' || s.ev.some(x => x.t === 'otrial'))) n = 'T20 league squads named'
    if (e.t === 'jlist' && (h.known >= 2 || h.with.dist || h.with.league) && !h.with.ranji) n = `State under-19 squad named`; if (e.t === 'klist' && h.known >= 3 && h.a >= 19) n = 'State under-23 squad named'; if (e.t === 'slist' && h.known >= 5) n = `State squad named, ${COMP[e.c].s}`; if (e.t === 'auction' && (h.reg || h.known >= 7 && h.fr == null)) n = 'IPL auction'; if (e.t === 'keep' && h.fr != null) n = 'IPL sides say who stays'; if (n) out.push({ d: e.d, n, t: e.t }) } return out
}
/** What comes next for you, a match or a date. */
export const upNext = s => { const m = next(s), e = dates(s).filter(x => x.d >= s.d && x.t !== 'review' || x.d === s.d).sort((a, b) => a.d - b.d)[0] || dates(s).at(-1); return m && (!e || m.d <= e.d) ? { m, d: m.d } : { e, d: e?.d ?? 364 } }
/** The one next step up, when it is decided, and where you stand for it now. */
export function ladder(s) {
  const h = s.h, st = STATES[s.st], D = dates(s), on = t => D.find(e => e.t === t)?.d, w = h.with, mk = (n, key, f, when, x = {}) => { const l = C.squad(s, key).filter(p => p.id !== 'hero'); h.inc = 0; const q = queue([...l, h], h, f, x.Q || SQ); return { n, at: q.at, of: q.of, g: q.g, ahead: q.ahead.slice(-3).reverse().map(p => p.n), names: q.L.slice(0, q.of).map(p => p.n), when, ...x } }
  const xi = (k, n) => { const key = w[k], c = s.comps[k]; return key && !c.done && c.rounds.at(-1).d >= s.d ? mk(n, key, COMP[k].f, null, { Q: XI, xi: 1 }) : null }
  if (h.known < 2 && h.a < 19 && !w.dist && on('trial') != null) { const y = h.yr[1]?.od; return { n: `${st.d[s.di]} under-19 squad`, when: on('trial'), trial: 1, club: y?.m ? y.k / y.m : null, m: y?.m || 0 } }
  if (w.ipl && !s.comps.ipl.done) return xi('ipl', 'The IPL eleven') || mk('The IPL eleven', w.ipl, 't20', null, { Q: XI, xi: 1 })
  for (const k of ['ranji', 'vht', 'smat']) if (w[k]) return xi(k, `${st.n} eleven`)
  if (h.known >= 5 || h.sen) { const e = D.find(e => e.t === 'slist'); return mk(`${st.n} senior squad`, 's' + s.st, 'od', e?.d) }
  if (w.league && !s.comps.league.done) return xi('league', `${tn(s, w.league)} eleven`)
  if (h.a < 19) { if (w.cooch && s.comps.cooch.rounds[0].d - 5 < s.d) return xi('cooch', `${st.n} under-19 eleven`); if (w.mankad && !s.comps.mankad.done) return xi('mankad', `${st.n} under-19 eleven`); return mk(`${st.n} under-19 squad`, 'j' + s.st, 'od', on('jlist')) }
  if (h.a < 23) return w.ck && !s.comps.ck.done ? xi('ck', `${st.n} under-23 eleven`) || mk(`${st.n} under-23 squad`, 'k' + s.st, 'fc') : mk(`${st.n} under-23 squad`, 'k' + s.st, 'fc', on('klist')); return mk(`${st.n} senior squad`, 's' + s.st, 'od', on('slist'))
}
