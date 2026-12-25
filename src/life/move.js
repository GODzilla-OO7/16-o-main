// Asking for a move: which sides you can try for, what overall each one wants, and what happens on trial day.
import { STATES, HOMES, IPL } from './places.js'
import * as C from './comps.js'
import { good, look, rank, overall, shown, GROUP, SQ, XI } from './people.js'
import { post, note, first, fixtures, trialOf, today, compN, hurt } from './life.js'
import { IPLs } from './ipl.js'
const { COMP, md, tn, fmtD } = C, BIG = { bat: 6, wk: 2, ar: 4, pace: 4, spin: 3 }, dm = { day: 'numeric', month: 'long' }
/** The overall a side wants: as good as the last man it would pick in your job. */
export function want(s, key) {
  const t = key[0], g = GROUP[s.h.r]; if (t === 'f') return Math.min(97, Math.round(shown(IPLs.cut(s, +key.slice(1), g))))
  const f = t === 't' ? 't20' : 'od', n = (t === 'c' ? XI : t === 't' ? BIG : SQ)[g], L = rank(C.squad(s, key).filter(p => GROUP[p.r] === g && p.id !== 'hero').map(p => ({ ...p, f: 0 })), f); return Math.round(shown(good(L[Math.min(n, L.length) - 1] || { r: s.h.r, b: 40, w: 40, l: 0 }, f)))
}
/** Which side of a state you would play in at your age. */
export const agek = (s, st) => (s.h.a < 19 ? 'j' : s.h.a < 23 ? 'k' : 's') + st
const clubNext = s => { const k = ['club', 'shield', 'summer'].find(k => s.comps[k].rounds[0].d > s.d); return k ? s.comps[k].rounds[0].d : 365 }
/** Everything on the Clubs page, with a reason beside anything you can't ask for now. */
export function doors(s) {
  const h = s.h, ov = overall(h), cold = k => { const d = s.no?.[k]; return d > today(s) ? `Ask again after ${fmtD(s, d - s.y * 400, dm)}` : '' }, busy = s.req ? 'You already have a trial to go to' : '', row = (key, x = {}) => ({ key, n: tn(s, key), want: want(s, key), off: x.off || busy || cold(key), me: x.me })
  const moving = s.joins ? 'You are already moving' : '', kc = s.clubs.map((_, i) => 'c' + i), clubs = kc.map(k => row(k, { me: k === 'c' + s.club, off: s.joins?.key === k ? `You join on ${fmtD(s, s.joins.d, dm)}` : moving })).sort((a, b) => a.want - b.want)
  const late = s.d > md(s.y, 7, 14), t20 = h.with.league ? [] : s.tl.map((_, i) => row('t' + i, { off: late ? 'Squads are full until next June' : '' })).sort((a, b) => a.want - b.want)
  const own = [], seen = k => Object.values(h.with).includes(k); for (const k of ['j', 'k', 's']) { const key = k + s.st; if (k === 'j' && h.a >= 19 || k === 'k' && (h.a < 19 || h.a >= 23)) continue; own.push(row(key, { me: seen(key), off: h.sure?.[key] === s.y ? 'You are on their list' : '' })) }
  const gone = s.moving != null ? `You start with ${STATES[s.moving].n} in June` : '', far = HOMES.filter(t => t.id !== s.st).map(t => row(agek(s, t.id), { off: gone })).sort((a, b) => a.want - b.want)
  const ipl = IPL.map((_, i) => row('f' + i, { me: h.fr === i, off: h.fr != null ? 'You are under contract' : !h.sen ? 'Only state senior players can be bought' : s.looked ? s.looked.f === i ? 'They will bid for you' : 'One side has already said yes' : s.d > md(s.y, 12, 8) ? 'The auction is over until next year' : '' })).sort((a, b) => a.want - b.want)
  return { ov, clubs, t20, own, far, ipl }
}
/** Ask. Too far off and they say no at once. Closer, and you get your day. */
export function request(s, key) {
  const w = want(s, key), ov = overall(s.h), n = tn(s, key); if (ov < w - 6) { (s.no ||= {})[key] = today(s) + 28; return { no: 1, t: `${n} turned you down. They don't think you're ready.` } }
  const F = fixtures(s), bad = d => F.some(f => d >= f.d - 1 && d <= f.d + f.days) || s.ev.some(e => !e.z && e.d === d); let d = Math.max(s.d + 4, hurt(s) ? s.h.inj - s.y * 400 + 3 : 0); while (bad(d) && d < 360) d++; if (d >= 360) return { no: 1, t: `${n} have no trials left this year. Ask again in June.` }
  s.req = { key, d }; s.ev.push({ d, t: 'mtrial', key }); s.ev.sort((a, b) => a.d - b.d); return { d, t: `${n} will have a look at you on ${fmtD(s, d, dm)}.` }
}
export function moveTrial(s, e) { s.req = null; if (hurt(s)) { const d = Math.min(358, s.h.inj - s.y * 400 + 4); if (d > s.d) { s.req = { key: e.key, d }; s.ev.push({ d, t: 'mtrial', key: e.key }); s.ev.sort((a, b) => a.d - b.d); note(s, `You are hurt, so the trial moved to ${fmtD(s, d, dm)}.`, 'hurt') } return null } const t = e.key[0]; s.trial = { ...trialOf(s, t === 't' || t === 'f' ? 't20' : t === 'c' ? 'dist' : 'u23'), k: 'mv', key: e.key, want: want(s, e.key), ov: overall(s.h), no: { c: 3, j: 4, t: 5, k: 6, s: 7, f: 9 }[t] }; return 'trial' }
/** Both tests done: they decide on your overall first, then on the day. */
export function decide(s) {
  const t = s.trial, h = s.h, n = tn(s, t.key), k = t.key[0], i = +t.key.slice(1); t.total = Math.round((t.got[0] + t.got[1]) * 5) / 10; t.day = s.d; t.ok = t.ov >= t.want && t.total >= 4.2; if (!t.ok) { (s.no ||= {})[t.key] = today(s) + 28; t.say = t.ov < t.want ? `${t.total >= 6 ? 'You did well on the day, but t' : 'T'}hey want an overall of ${t.want}, and yours is ${t.ov}. Improve and try again.` : 'You are good enough, but it was a bad day. Ask again in four weeks.'; return }
  if (k === 'c') { const d = clubNext(s); s.joins = { key: t.key, d }; t.say = `You passed. You start for ${n} ${d > 364 ? 'in June' : `on ${fmtD(s, d, dm)}`}, when the next competition begins.` }
  else if (k === 't') { h.with.league = t.key; first(s, 'pick:4', `Picked for ${n}`); t.say = `You passed. You are in the squad for the ${compN(s, 'league')}.` }
  else if (k === 'f') { s.looked = { f: i, y: s.y }; t.say = `You passed. ${n} will bid for you at the auction on 16 December.` }
  else if (i !== s.st) { s.moving = i; t.say = `You passed. You start with ${STATES[i].n} in June.` }
  else { (h.sure ||= {})[t.key] = s.y; h.known = Math.max(h.known, { j: 3, k: 5, s: 6 }[k]); const now = Object.entries(COMP).filter(([c, D]) => D.tm === k && s.comps[c] && !s.comps[c].done && s.comps[c].rounds[0].d - 5 <= s.d && s.comps[c].rounds.at(-1).d > s.d + 2 && !h.with[c]).map(([c]) => c); now.forEach(c => { h.with[c] = t.key }); t.say = now.length ? `You passed. You are in the ${n} squad from today.` : `You passed. Your name goes on the next ${n} list.` }
  post(s, n, 'Your trial', t.say)
}
/** Change clubs: the new side's people are your people now. */
export function join(s, key) { s.joins = null; s.club = +key.slice(1); s.mates = C.squad(s, key).slice(0, 13).map(p => ({ ...p, id: s.nid++ })); s.sv++; s.cap = s.mates.reduce((a, b) => a.a >= 23 && look(a, 'od') > look(b, 'od') ? a : b).id; for (const c of ['club', 'shield', 'summer']) if (s.comps[c] && s.comps[c].rounds[0].d >= s.d) s.h.with[c] = key; first(s, 'club:' + s.club + s.y, `Joined ${s.clubs[s.club]}`) }
