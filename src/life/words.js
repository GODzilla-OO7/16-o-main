// What gets said and printed. Every line is made from something that really happened in this career.
import * as S from './sim.js'
import * as C from './comps.js'
import { STATES } from './places.js'
import { GN, GROUP, clamp, good } from './people.js'
import { compN } from './life.js'
const { COMP, tn, fmtD } = C, last = n => n.split(' ').at(-1), one = (s, k, a) => a[Math.abs(s.seed + k * 7 + s.d) % a.length]
export const nth = n => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || ~~(n / 10) === 1 ? 0 : n % 10])
const isB = r => r === 'pace-bowler' || r === 'spin-bowler'
/** Your figures the way a scorebook writes them. */
export function fig(x, r) { if (!x) return 'DNB'; const b = (x.inn || []).map(q => `${q[0]}${q[1] ? '*' : ''}`).join(' & '), w = (x.bw || []).map(q => `${q[0]}/${q[1]}`).join(' & '); return isB(r) ? w || b || 'DNB' : r === 'all-rounder' ? [b, w].filter(Boolean).join(', ') || 'DNB' : b || w || 'DNB' }
const long = x => { const b = (x?.inn || []).map(q => `${q[0]}${q[1] ? ' not out' : ''}`).join(' and '), w = (x?.bw || []).filter(q => q[2] >= 6).map(q => `${q[0]} for ${q[1]}`).join(' and '); return [b, w].filter(Boolean).join(', and took ').replace(/^and took /, '') || 'nothing to do' }
export const did = (x, r) => { const b = (x?.inn || []).map(q => `${q[0]}${q[1] ? ' not out' : ''}`).join(' and '), w = (x?.bw || []).filter(q => q[2] >= 6).map(q => `${q[0]} for ${q[1]}`).join(' and '); return b && w ? isB(r) ? `took ${w} and made ${b}` : `made ${b} and took ${w}` : b ? `made ${b}` : w ? `took ${w}` : 'did not get to bat or bowl' }
const how = (s, m, res) => !res.w ? 'drew with' : res.w === m.key ? 'beat' : 'lost to'
export function card(s, m, g, res) {
  const b = g.S.findIndex(x => x.k === m.key), L = S.lines(g).hero, win = res.w ? res.w === m.key ? 1 : -1 : 0
  return { id: `${s.y}:${s.d}:${m.c}`, y: s.y, d: s.d, c: m.c, comp: compN(s, m.c), ko: m.ko, us: tn(s, m.key), opp: tn(s, m.opp), f: g.f, w: win, res: win > 0 ? `Won by ${res.by}` : win < 0 ? `Lost by ${res.by}` : `Drawn${res.lead ? res.lead === m.key ? ', with the first-innings lead' : ', without the first-innings lead' : ''}`, sc: [0, 1].map(k => g.inn.filter(i => i.t === (k ? 1 - b : b)).map(S.score).join(' & ')), fig: fig(L, s.h.r), long: did(L, s.h.r), r: L ? L.r : 0, wk: L ? L.w : 0,
    inn: g.inn.map(i => ({ n: g.S[i.t].n, me: i.t === b, sc: S.score(i), ov: S.ovs(i.balls), bat: i.bat.map((q, k) => q[2] ? [g.S[i.t].xi[k].n, q[0], q[1], q[2] === 2 ? last(g.S[1 - i.t].xi[q[3]]?.n || '') : 0, g.S[i.t].xi[k].id === 'hero' ? 1 : 0] : 0).filter(Boolean), bowl: i.bowl.map((q, k) => q[0] ? [g.S[1 - i.t].xi[k].n, S.ovs(q[0]), q[1], q[2], g.S[1 - i.t].xi[k].id === 'hero' ? 1 : 0] : 0).filter(Boolean) })) }
}
export const rain = (s, m) => one(s, 1, [`Rain. The match against ${tn(s, m.opp)} was called off. Everyone sat in the pavilion until three, then went home.`, `The ground was under water, so there was no match against ${tn(s, m.opp)}.`, `Rained off against ${tn(s, m.opp)}. The scorer took the tea home.`])
export const bench = (s, m, X, res) => { const q = X.q, a = q.ahead[q.of - 1] || q.ahead.at(-1); return `Not in the eleven against ${tn(s, m.opp)}.${a ? ` ${a.n} played ahead of you.` : ''} ${!res.w ? 'It was a draw.' : res.w === m.key ? 'Your side won.' : 'Your side lost.'}` }
export const hurt = s => { const w = Math.max(1, Math.round((s.h.inj - s.y * 400 - s.d) / 7)); return `${s.h.injN[0].toUpperCase()}${s.h.injN.slice(1)}. About ${w} week${w > 1 ? 's' : ''} out.` }
export const debut = (s, m, x) => `First match for ${tn(s, m.key)}: ${did(x, s.h.r)} against ${tn(s, m.opp)}`
const PAPER = s => ({ local: `${STATES[s.st].d[s.di]} Express`, state: `The ${STATES[s.st].n} Mail`, nat: 'The Morning Wicket' }), paper = (s, lv) => PAPER(s)[lv >= 7 ? 'nat' : lv >= 3 ? 'state' : 'local']
const score = c => `${c.sc[0]} to ${c.sc[1]}`
export const cupNews = (s, c, N, won) => { const f = c.ko.at(-1)?.M?.[0], w = tn(s, c.win), o = f && tn(s, f[0] === c.win ? f[1] : f[0]), r = f?.[2], R = C.leaders(c, 'r', 1)[0], W = C.leaders(c, 'w', 1)[0], P = c.P.hero, D = COMP[c.k]; return { p: paper(s, D.lv), h: `${w} win the ${N}`, b: [f ? r.rain ? `${w} were given the ${N} after rain ruined the final against ${o}. They had finished higher in the table.` : `${w} beat ${o} in the final by ${r.by}. The scores: ${tn(s, f[0])} ${r.a}, ${tn(s, f[1])} ${r.b}.` : `${w} finished top of the table.`, R && W ? `${R.n} made the most runs, ${R.r} at a best of ${R.h}. ${W.n} took the most wickets, ${W.w}.` : '', P ? `${s.h.n} ${won ? 'was part of the winning side' : `played ${P.m} match${P.m > 1 ? 'es' : ''}`}: ${P.r} runs${P.w ? ` and ${P.w} wickets` : ''}.` : ''].filter(Boolean) } }
export const debutNews = (s, m, x, res) => ({ p: paper(s, COMP[m.c].lv), h: `${last(s.h.n)} plays first match for ${tn(s, m.key)}`, b: [`${s.h.n}, ${s.h.a}, played for ${tn(s, m.key)} for the first time on ${fmtD(s, s.d, { day: 'numeric', month: 'long' })}, in the ${compN(s, m.c)}, and ${did(x, s.h.r)}.`, `${tn(s, m.key)} ${how(s, m, res)} ${tn(s, m.opp)}${res.w ? ` by ${res.by}` : ''}.`] })
export const featNews = (s, m, x, res) => { const D = COMP[m.c], n = last(s.h.n), t = x.inn.find(q => q[0] >= 100), f = (x.bw || []).find(q => q[0] >= 5), h = t ? `${n} makes ${t[0]} against ${tn(s, m.opp)}` : f ? `${n} takes ${f[0]} for ${f[1]}` : `${n} ${res.w === m.key ? 'stars as' : 'shines but'} ${tn(s, m.key)} ${res.w === m.key ? 'win' : res.w ? 'lose' : 'draw'}`, P = s.comps[m.c].P.hero; return { p: paper(s, D.lv), h, b: [`${s.h.n} ${did(x, s.h.r)} in the ${compN(s, m.c)}${m.ko ? ` ${m.ko.toLowerCase()}` : ''} against ${tn(s, m.opp)}.`, `${tn(s, m.key)} ${how(s, m, res)} them${res.w ? ` by ${res.by}` : ''}.`, P && P.m > 1 ? `That makes ${P.r} runs${P.w ? ` and ${P.w} wickets` : ''} in ${P.m} matches in this competition.` : ''].filter(Boolean) } }
export const listNews = (s, x) => { const mates = x.names.filter(n => !n.me).slice(0, 4).map(n => n.n); return { p: paper(s, 2), h: `${STATES[s.st].d[s.di]} name under-19 squad`, b: [`${x.names.length} players were picked after trials on 11 July. ${s.h.n}, of ${s.clubs[s.club]}, is one of them.`, `Others in the squad include ${mates.slice(0, 3).join(', ')} and ${mates[3]}.`] } }
export const stateNews = (s, c) => ({ p: paper(s, COMP[c].lv), h: `${last(s.h.n)} in ${STATES[s.st].n} squad for the ${COMP[c].n}`, b: [`${s.h.n}, ${s.h.a}, has been picked by ${STATES[s.st].n}. The first match is on ${fmtD(s, s.comps[c].rounds.find(r => r.d >= s.d)?.d ?? s.d, { day: 'numeric', month: 'long' })}.`, s.h.last[0] ? `Recent scores: ${s.h.last.slice(0, 4).map(l => l.t).join(', ')}.` : ''].filter(Boolean) })
/** The reason behind a yes or a no, in numbers you can check. */
export function why(s, x, c) {
  const g = x.q.g, h = s.h, one_ = GN[g][0], many = GN[g][1], place = `You were ${nth(x.q.at)} of the ${many}, and ${x.q.of} got in.`
  if (x.total != null) return [place, x.in ? `Your trial mark was ${x.total}. The last ${one_} picked had ${x.cut}.` : `Your trial mark was ${x.total}. You needed ${x.cut}.`]
  const P = Object.values(s.comps).filter(k => k.P.hero && COMP[k.k].lv >= 2).sort((a, b) => COMP[b.k].lv - COMP[a.k].lv)[0], n = P && `The selectors looked at your ${P.P.hero.r} runs${P.P.hero.w ? ` and ${P.P.hero.w} wickets` : ''} in the ${compN(s, P.k)}.`
  return [n, place, x.in ? x.left && `${x.left} just missed out.` : x.ahead.length && `Ahead of you: ${x.ahead.slice(0, 3).join(', ')}.`, h.f > 1.5 ? 'Your recent form helped.' : h.f < -1.5 ? 'Your recent scores counted against you.' : ''].filter(Boolean)
}
export function review(s) {
  const h = s.h, L = Object.keys(h.yr).map(Number).sort((a, b) => b - a), top = L[0] || 1, rows = L.flatMap(l => Object.entries(h.yr[l]).map(([f, q]) => ({ l, f, q }))); const lines = s.log.filter(x => x.y === s.y).map(x => ({ d: x.d, t: x.t })); return { y: s.y, a: h.a, top, rows, lines, cups: (h.cups || []).filter(c => c.y === s.y) }
}
export const LVN = { 1: 'Club', 2: 'District', 3: 'State under-19', 4: 'State T20 league', 5: 'State under-23', 7: 'State senior side', 9: 'IPL' }, FN = { t20: 'T20', od: 'One-day', fc: 'Long matches' }
export const money = n => n >= 1e7 ? `Rs ${(n / 1e7).toFixed(2).replace(/\.?0+$/, '')} crore` : n >= 1e5 ? `Rs ${(n / 1e5).toFixed(1).replace(/\.0$/, '')} lakh` : `Rs ${n.toLocaleString('en-IN')}`
export const auctionNews = (s, a) => ({ p: 'The Morning Wicket', h: a.sold ? `${IPLN(a.f)} buy ${last(s.h.n)}` : `${last(s.h.n)} goes unsold`, b: [a.sold ? `${IPLN(a.f)} bought ${s.h.n} of ${STATES[s.st].n} for ${money(a.price)} at today's auction.` : `No side bid for ${s.h.n} of ${STATES[s.st].n} at today's auction.`, a.top ? `The highest price of the day was ${money(a.top.price)}, for ${a.top.n} (${IPLN(a.top.f)}).` : ''].filter(Boolean) })
import { IPL } from './places.js'
const IPLN = i => IPL[i].n
