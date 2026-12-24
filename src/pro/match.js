// Turns a career fixture into a playable moment for the 3D match, or a full ball-by-ball simulation.
import { newInnings, simInnings, battingOrder } from '../season/engine.js'
import { LEAGUES, CLUBS, SKINS } from './data.js'
import * as W from './world.js'
const { R, ri, rr, any, chance, clamp, squad, byId, cn, ovr, eff, isBowl } = W
const slim = (p, x = {}) => ({ id: p.id, name: p.n, role: p.r === 'middle-order' ? 'middle-order' : p.r, nationality: p.nat, batting: Math.round(clamp(p.b + (p.f || 0), 5, 99)), bowling: Math.round(clamp(p.w + (p.f || 0), 0, 99)), overall: Math.round(eff(p)), ...x })
/** Both elevens for the next match, with you in yours when you are picked. */
export function sides(s, { nat = false, coach } = {}) {
  if (nat) { const my = byId(s, 'hero'), a = W.nationXI(s, my.nat, p => p.id === 'hero' ? 999 : eff(p)), b = W.nationXI(s, s.nat.opp); return { a, b, us: my.nat, them: s.nat.opp } }
  const c = s.mode === 'manager' ? s.m.c : byId(s, 'hero').c, o = s.ko ? s.ko.opp : oppOf(s, c), a = coach || W.bestXI(squad(s, c)), b = W.bestXI(squad(s, o)); return { a, b, us: cn(c), them: cn(o), c, o }
}
export const oppOf = (s, c) => { const g = s.fix[s.clubs[c].lg][s.week]?.find(f => f.includes(c)); return g ? (g[0] === c ? g[1] : g[0]) : -1 }
/** The eleven the coach sends out: `now` is your rating on the day, `score` how he ranks people. */
export function eleven(s, score) { return W.bestXI(squad(s, byId(s, 'hero').c), score) }
export const xiFor = (list, now) => battingOrder(list.map(p => p.id === 'hero' && now ? slim(p, { batting: clamp(p.b + now, 5, 99), bowling: clamp(p.w + now, 0, 99) }) : slim(p)))
/** Ball by ball, both innings. `edge` nudges your side: a study session, a good plan. */
const dice = (s, f) => { const st = Math.random; Math.random = () => R(s); try { return f() } finally { Math.random = st } }
/** Lift or lower a side: a plan, a pitch, a talk at half time. */
export const lift = (l, e = 0, bt = 0, bw = 0) => l.map(p => ({ ...p, batting: clamp(p.batting + e + bt, 5, 99), bowling: clamp(p.bowling + e + bw, 0, 99) }))
export const onGround = (l, k) => { const P = W.PITCH[k]; return !P ? l : l.map(p => ({ ...p, batting: clamp(p.batting + P.b, 5, 99), bowling: clamp(p.bowling + (p.role === 'pace-bowler' ? P.pace : p.role === 'spin-bowler' ? P.spin : 0), 0, 99) })) }
export const firstHalf = (s, a, B, bats = R(s) < .5) => dice(s, () => { const i = newInnings({ batTeam: 'a', bowlTeam: 'b', batXI: bats ? a : B, bowlXI: bats ? B : a }); simInnings(i); return { i, bats } })
export function play(s, A, B, { edge = 0, bats = R(s) < .5 } = {}) { const a = lift(A, edge); return secondHalf(s, a, B, firstHalf(s, a, B, bats)) }
export function secondHalf(s, a, B, { i: i1, bats }) {
  const st = Math.random; Math.random = () => R(s); try { const i2 = newInnings({ batTeam: 'b', bowlTeam: 'a', batXI: bats ? B : a, bowlXI: bats ? a : B, target: i1.runs + 1 }); simInnings(i2); const u = bats ? i1 : i2, t = bats ? i2 : i1, lines = {}; for (const i of [i1, i2]) { for (const b of i.bat) if (b.in || b.balls) (lines[b.id] ||= { r: 0, w: 0 }, lines[b.id].r = b.runs, lines[b.id].bat = true); for (const w of i.bowl) if (w.balls) { const l = lines[w.id] ||= { r: 0, w: 0 }; l.w = w.wkts; l.bowl = true } }
    let won = u.runs > t.runs; if (u.runs === t.runs) won = R(s) < .5; const hb = u.bat.find(b => b.id === 'hero'), hw = t.bowl.find(b => b.id === 'hero'); return { won, us: u.runs, them: t.runs, usW: u.wkts, themW: t.wkts, first: bats, lines, h: { r: hb?.runs || 0, balls: hb?.balls || 0, out: !!hb?.out, bat: !!(hb?.in || hb?.balls), w: hw?.wkts || 0, runs: hw?.runs || 0, bowled: hw?.balls || 0 }, card: [u, t].map(i => ({ runs: i.runs, wkts: i.wkts, balls: i.balls, bat: i.bat.filter(b => b.in || b.balls).sort((x, y) => y.runs - x.runs).slice(0, 3).map(b => ({ n: b.name, r: b.runs, b: b.balls, no: !b.out })), bowl: i.bowl.filter(b => b.balls).sort((x, y) => y.wkts - x.wkts || x.runs - y.runs).slice(0, 2).map(b => ({ n: b.name, w: b.wkts, r: b.runs })) })) } } finally { Math.random = st }
}
import { coachScore, today } from './hero.js'
export function setup(s, { nat = false } = {}) { const inn = nat || s.sel.in, S = sides(s, { nat, coach: nat ? null : eleven(s, coachScore(s)) }), t = today(s), now = t.now - t.base; const g = ground(s, S.c); return { ...S, in: inn, pitch: g, A: onGround(xiFor(S.a, inn ? now : 0), g), B: onGround(xiFor(S.b), g) } }
/** The home side's pitch. Finals and internationals are played on a flat one. */
export const ground = (s, c) => s.ko || c == null || s.week > 13 ? 'flat' : W.pitchOf(s.fix[s.clubs[c].lg][s.week].find(f => f.includes(c))[0])
export function simMatch(s, { nat = false, edge = 0 } = {}) { const S = setup(s, { nat }), o = play(s, S.A, S.B, { edge: edge + (s.h.study ? 2 : 0) }); return { ...o, in: S.in, oppN: S.them, oppId: S.o, played: false } }
/** The moment you play: what is asked depends on your role, the opponent and the size of the match. */
export function moment(s, S, { role, nat = false, big = '', perks = [], study = false, hero }) {
  const lg = nat ? 'zen' : s.clubs[S.c].lg, d = strengthGap(S), no = clamp(Math.round(LEAGUES[lg].no + 2 + (big ? 2 : 0) - d * .18 + (nat ? 1 : 0) + rr(s, -1, 1)), 1, 16), B = ['chase', 'chase', 'chase', 'survive'], O = ['defend', 'defend', 'defend', 'hunt']
  const pool = role === 'all-rounder' || role === 'any' ? [...B, ...O] : isBowl(role) ? O : B, kind = big === 'Final' ? any(s, pool.filter(k => k === 'chase' || k === 'defend')) : any(s, pool), balls = kind === 'survive' ? ri(s, 6, 9) : kind === 'hunt' ? ri(s, 9, 12) : any(s, [6, 6, 8, 9]), rate_ = 1.35 + no * .055 + rr(s, -.15, .15)
  const need = kind === 'chase' ? Math.round(balls * rate_) : kind === 'defend' ? Math.round(balls * (2.35 - no * .045 + rr(s, -.15, .15))) : kind === 'hunt' ? (balls > 10 ? 3 : 2) : 0, bat = kind === 'chase' || kind === 'survive', turn = kind !== 'survive' && chance(s, .55) ? { k: role === 'all-rounder' || role === 'any' ? (bat ? 'bowl' : 'bat') : bat ? 'bat' : 'bowl', over: ri(s, 5, 15), par: ri(s, 7, 9) } : null
  return { kind, need: Math.max(4 * (kind !== 'hunt' && kind !== 'survive'), need), balls, down: ri(s, 4, 6), ...(turn ? { turn } : {}), no, boss: big ? 1 : 0, final: big === 'Final' ? (nat ? 'Nations Cup' : LEAGUES[lg].n) : undefined, lives: lg === 'fro' && !big ? 2 : 1, perks: [...perks, ...(study ? ['start'] : [])], hero }
}
export const strengthGap = S => { const f = l => { const b = l.map(p => p.batting).sort((x, y) => y - x).slice(0, 7), w = l.map(p => p.bowling).sort((x, y) => y - x).slice(0, 5); return (b.reduce((a, v) => a + v, 0) / 7 + w.reduce((a, v) => a + v, 0) / 5) / 2 }; return f(S.A) - f(S.B) }
/** The rest of the scorecard around a moment you played, so the table, the averages and your record all agree. */
export function around(s, S, o) { let r; for (let i = 0; i < 14; i++) { r = play(s, S.A, S.B); if (r.won === !!o.won) break } if (r.won !== !!o.won) { [r.us, r.them] = o.won ? [Math.max(r.us, r.them) + 1, Math.min(r.us, r.them)] : [Math.min(r.us, r.them), Math.max(r.us, r.them) + 1]; r.won = !!o.won } const h = o.hero; if (h && S.in) { r.h = { r: h.runs || 0, balls: h.balls || 0, out: h.out, bat: h.bat, w: h.wkts || 0, runs: h.conceded || 0, bowled: h.bowled || 0 } } return { ...r, in: S.in, oppN: S.them, oppId: S.o, played: true, card: null } }
/** Faces for invented players: always the same for the same person. */
export function lookRow(p, sex) { let h = 2166136261; for (const c of p.n) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h >>>= 0; const g = (n, k) => (h >>> k) % n, [a, b] = SKINS[p.nat] || [4, 7], w = sex === 'w', H = w ? ['highpony', 'plait', 'lowbun', 'bob', 'curls', 'flow', 'braids'] : ['short', 'fade', 'side', 'quiff', 'curly', 'buzz', 'wavy', 'spiky', 'short', 'long']; return [(w ? 162 : 172) + g(20, 3) + (p.r === 'pace-bowler' ? 6 : 0), ['slim', 'lean', 'avg', 'strong', 'lean', 'burly'][g(6, 5)], a + g(b - a + 1, 7), ['oval', 'round', 'square', 'long', 'tri', 'diamond'][g(6, 9)], ['small', 'avg', 'broad', 'long', 'hook'][g(5, 11)], H[g(H.length, 13)], a <= 2 && g(3, 4) ? ['brown', 'blond', 'ginger', 'dark'][g(4, 6)] : 'black', w ? 'none' : ['none', 'stubble', 'short', 'full', 'goatee', 'tache'][g(6, 17)], g(5, 19) ? 'R' : 'L', g(6, 21) ? 'R' : 'L', p.r === 'spin-bowler' ? ['off', 'leg'][g(2, 2)] : p.r === 'pace-bowler' ? 'fast' : 'medium', 1 + g(98, 1), [g(5, 8) === 0 ? 'armsleeve' : '', g(7, 6) === 0 ? 'headband' : '', w ? 'w' : ''].filter(Boolean).join(',')].join('|') }
