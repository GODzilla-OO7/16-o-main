// Plays whole player careers with different kinds of people, and checks that the choices matter.
import * as H from '../../src/pro/hero.js'
import * as W from '../../src/pro/world.js'
import { simMatch } from '../../src/pro/match.js'
import * as A from '../../src/pro/ahead.js'
const N = +process.argv[2] || 40, show = process.argv[3]
export const HL = [], TXT = []
export const STY = {
  good: { pick: (s, o) => (s.h.energy < 40 && o.find(c => c.id === 'rest')) || o.find(c => c.id === 'learn') || o.find(c => c.id.startsWith('t_')) || o[0], edge: 1, move: 'up' },
  lazy: { pick: (s, o) => o.find(c => c.id === 'sponsor') || o.find(c => c.id === 'rest') || o.at(-1), edge: 0, move: 'cash' },
  rand: { pick: (s, o) => o[Math.floor(Math.random() * o.length)], edge: 0, move: 'any' },
}
export function career(seed, sty, role = 'opener', path = 'gift') {
  const S = STY[sty]; let s = H.newHero({ name: 'Test Player', nation: 'India', role, age: 18, sex: 'm' }, path, seed), guard = 0; const ev = {}, D = {}
  while (s.phase !== 'end' && guard++ < 6000) {
    if (guard % 97 === 0) s = JSON.parse(JSON.stringify(s)); const p = H.me(s); for (const k in s.h.k) if (!Number.isFinite(s.h.k[k])) throw Error('NaN ' + k)
    if (s.ev) { const e = H.E(s.ev.id), o = e.o(s, s.ev.x); e.t(s, s.ev.x); e.who(s, s.ev.x); ev[s.ev.id] = (ev[s.ev.id] || 0) + 1; const t = H.answer(s, Math.floor(Math.random() * o.length)); if (/undefined|NaN/.test(t)) throw Error(s + t); continue }
    if (s.phase === 'window') {
      if (p.c < 0 && s.year > 1 && s.h.sold !== s.year && !s.lastResort && sty === 'rand') { H.auction(s, H.bases(s)[1].v); D.auc = (D.auc || 0) + 1; if (s.auc.sold == null) D.unsold = (D.unsold || 0) + 1; H.auctionDone(s); continue }
      for (const o of [...s.offers]) if (S.move !== 'any' && H.canAsk(o, 'fee')) H.ask(s, o.id, 'fee')
      const g = s.offers.filter(o => o.kind !== 'loan' && H.clubSays(s, o).ok), v = o => S.move === 'cash' ? o.wage : S.move === 'up' ? s.clubs[o.club].q * 1.2 + { star: 6, regular: 5, rotation: -2, prospect: -14 }[o.role] : Math.random() * 50, b = g.sort((x, y) => v(y) - v(x))[0]
      if (b && (p.c < 0 || (b.kind === 'renew' ? p.y < 2 : S.move === 'any' ? Math.random() < .3 : S.move === 'cash' ? b.wage > p.wg * 1.2 : s.clubs[b.club].q > s.clubs[p.c].q + 2 && ['regular', 'star'].includes(b.role)))) { H.sign(s, b.id); if (s.lastResort) { D.last = (D.last || 0) + 1; H.closeWindow(s) } continue }
      if (s.lastResort) { H.sign(s, s.offers[0].id); D.last = (D.last || 0) + 1; H.closeWindow(s) } else A.day(s); continue }
    if (s.phase === 'review') { if (p.a >= 36 || (p.a > 33 && W.ovr(p) < 58)) { H.retire(s); break } H.nextYear(s); continue }
    if (s.step === 'plan') { A.choose(s, S.pick(s, s.opts)); continue }
    const nat = s.phase === 'nations', o = simMatch(s, { nat, edge: S.edge }); A.finish(s, o); for (const a of s.press) if (!s.seenA?.[a.id]) { (s.seenA ||= {})[a.id] = 1; HL.push(a.h); if (/undefined|NaN|null|Free agent/.test(a.h + a.b.join())) throw Error(JSON.stringify(a)); TXT.push(a) }
  }
  if (guard >= 6000) throw Error('stuck ' + s.phase + s.step); s.ev_ = ev; s.D = D; return s
}
if (process.argv[1].endsWith('hero.mjs')) {
  const roles = ['opener', 'middle-order', 'pace-bowler', 'spin-bowler', 'all-rounder', 'wicket-keeper'], paths = ['gift', 'grind', 'power'], sig = new Set(), EV = {}
  for (const sty of (show ? [show] : Object.keys(STY))) { const L = []; const t0 = Date.now(); for (let i = 0; i < N; i++) { const s = career(1000 + i * 7919, sty, roles[i % 6], paths[i % 3]); L.push(s); for (const k in s.ev_) EV[k] = (EV[k] || 0) + s.ev_[k]; sig.add(s.h.hist.map(y => y.c + ':' + y.r + ':' + y.w).join()) }
    const m = f => (L.reduce((a, s) => a + f(s), 0) / N).toFixed(1), at = a => m(s => s.h.hist.find(y => y.a === a)?.o || 0); console.log(sty, { ms: Date.now() - t0, ovr18: at(18), o21: at(21), o24: at(24), o28: at(28), o32: at(32), o35: at(35), played1: m(s => s.h.hist[0].m), perYear: m(s => H.total(s).m / s.h.hist.length), avg: m(s => s.h.hist.reduce((a, y) => a + y.avg, 0) / s.h.hist.length), clubs: m(s => new Set(s.h.hist.map(y => y.c)).size), zen: m(s => s.h.hist.filter(y => y.c < 8).length), cups: m(s => s.h.cups.length), awards: m(s => s.h.awards.length), caps: m(s => s.h.caps), cash: m(s => s.h.cash / 100), fans: m(s => s.h.fans), trust: m(s => s.h.trust), legacy: m(s => H.legacy(s).score), win: m(s => s.h.w / (s.h.w + s.h.l) * 100), auc: m(s => s.D.auc || 0), unsold: m(s => s.D.unsold || 0), last: m(s => s.D.last || 0), kb: m(s => JSON.stringify(s).length / 1024) })
    const best = {}; L.forEach(s => { const n = H.legacy(s).n; best[n] = (best[n] || 0) + 1 }); console.log('  ', best) }
  console.log('articles per season', (HL.length / N / 18 / (show ? 1 : 3)).toFixed(1), 'repeat headlines', (100 - new Set(HL).size / HL.length * 100).toFixed(1) + '%'); if (process.argv[4]) for (const a of TXT.slice(0, 2000).filter((_, i) => i % +process.argv[4] === 0)) console.log('\n## ' + a.h + '\n' + a.b.join('\n'))
  console.log('different careers', sig.size, 'of', N * 3); console.log('events', EV); const { EVENTS } = await import('../../src/pro/events.js'); console.log('never seen', EVENTS.filter(e => !EV[e.id]).map(e => e.id))
}
