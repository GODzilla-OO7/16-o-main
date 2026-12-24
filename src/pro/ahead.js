// Simming: one match, a week, or up to a date. It always stops when something needs you.
import * as H from './hero.js'
import * as W from './world.js'
import * as P from './press.js'
import { simMatch } from './match.js'
/** What you would do with a week if nobody asked: rest when tired, otherwise finish what you are learning, then train. */
export const auto = s => (s.h.energy < 42 && s.opts.find(c => c.id === 'rest')) || (s.h.energy < 30 && s.opts.find(c => c.cost <= 4)) || s.opts.find(c => c.id === 'learn') || s.opts.find(c => c.id.startsWith('t_')) || s.opts[0]
/** Play or sim, everything after your match goes through here, so the records, table, inbox and paper always agree. */
export function finish(s, o) {
  const nat = s.phase === 'nations', ko = s.ko, st = nat ? s.nat.st : ko?.st, p = H.me(s), c = p.c, w = s.week, us = nat ? p.nat : W.cn(c), out = H.afterMatch(s, o, { oppN: o.oppN, nat, big: !!st }), was = s.phase
  const L = { opp: o.oppN, us, won: o.won, sc: [o.us, o.usW, o.them, o.themW], in: o.in, h: o.h, m: out.m, st, w }; const rep = () => P.report(s, { ...o, usN: us, usId: c }, { nat, big: st })
  if (nat) { rep(); H.endNat(s, o) } else if (ko) { rep(); H.endKO(s, o) } else { const tab = s.week; H.endRound(s, o); const k = s.week; s.week = tab; rep(); P.week(s, w); s.week = k; if (chanceOdd(s)) P.odd(s) }
  if (was !== 'review' && s.phase === 'review') P.finals(s); if (p.inj && !L.inj && out.notes.some(n => n.startsWith('Injured'))) W.mail(s, 'The physio', `Out for ${p.inj} ${p.inj === 1 ? 'week' : 'weeks'}`, 'Rest it properly. If you come back early, you will be back in here by Tuesday.', { k: 'inj' })
  if (s.phase === 'week' && s.week === 10 && p.y <= 1) W.mail(s, 'Your agent', 'Your contract runs out in the summer', 'You can ask for a new deal now, or wait and be free to talk to anyone. Free players can also enter the Zenith auction.', { k: 'renew' })
  return { ...out, L }
}
const chanceOdd = s => W.chance(s, .25)
export const choose = (s, c) => { const r = H.doChoice(s, c); H.stir(s); H.toMatch(s); return r }
/** until: a week number, or 99 for the end of the season. Returns what happened and why it stopped. */
export function ahead(s, until) {
  const log = []; for (let i = 0; i < 40; i++) {
    if (s.ev) return { log, why: 'A message needs your answer.', to: 'inbox' }; if (s.phase === 'window') return { log, why: 'The transfer window is open.', to: 'moves' }; if (s.phase === 'review') return { log, why: 'The season is over.', to: 'home' }; if (s.phase !== 'week' && log.length) return { log, why: s.phase === 'playoff' ? `You are in the ${s.ko.st.toLowerCase()}.` : `Your country needs you: the ${s.nat.st.toLowerCase()}.`, to: 'home' }
    if (s.phase === 'week' && s.week >= until) return { log, why: '', to: 'home' }; if (s.step === 'plan') { choose(s, auto(s)); if (s.ev) continue }
    const inj = H.me(s).inj, sel = s.h.wasIn0 ?? true, r = finish(s, simMatch(s)); log.push(r.L); if (!inj && H.me(s).inj > 1) return { log, why: `You are injured, out for ${H.me(s).inj} weeks.`, to: 'inbox' }; if (sel && !r.L.in && !inj) { s.h.wasIn0 = false; return { log, why: 'You have lost your place in the side.', to: 'inbox' } } if (r.L.in) s.h.wasIn0 = true
  } return { log, why: '', to: 'home' }
}
/** One day of the window, with the paper that follows it. */
export function day(s) { const w = s.week, was = s.phase; H.nextDay(s); P.deals(s, s.today, s.day, s.phase === 'week'); if (s.phase === 'week' && was === 'window') opened(s, w) }
export function opened(s, w) { P.moved(s); if (!w) P.preview(s, s.clubs[H.me(s).c].lg) }
