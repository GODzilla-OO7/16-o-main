// The IPL side of the year: who is kept in November, the auction in December, the season from late March.
import { IPL, STATES } from './places.js'
import * as C from './comps.js'
import * as T from './words.js'
import { R, make, good, look, rank, choose, GROUP, SQ, clamp, heroMain, shape } from './people.js'
import { post, news, note, first, trialOf, wantRole } from './life.js'
import { listed } from './folk.js'
import { ASK } from './asks.js'
export const val = (s, p) => good(p, 't20') + (p.a <= 22 ? 2.5 : p.a >= 33 ? -3 : 0) + (p.f || 0) * .5 + (p.id === 'hero' ? (s.h.cred || 0) * .8 : 0)
const men = (s, f) => s.fr[f].map(i => C.person(s, i)).filter(Boolean)
/** The weakest man a franchise has in your job: you must look better than him to be worth a place. */
const cut = (s, f, g) => { const l = men(s, f).filter(p => !p.os && GROUP[p.r] === g).map(p => val(s, p)).sort((a, b) => a - b); return l[0] ?? 60 }
const release = s => { s.rel = []; if (s.bought) return; s.fr = s.fr.map(l => { const P = l.map(i => C.person(s, i)).filter(Boolean).sort((a, b) => val(s, a) - val(s, b)), go = [...P.filter(p => !p.os).slice(0, 3), ...P.filter(p => p.os).slice(0, 1)]; s.rel.push(...go.map(p => p.id)); return P.filter(p => !go.includes(p)).map(p => p.id) }); s.sv++ }
function buy(s, big) { // everybody else's auction. The first one is the real one of December 2026.
  if (s.bought && big) { let t = null; for (const [i, f, price] of s.bought) { const p = C.person(s, i); if (!p || s.fr[f].length >= 25) continue; s.fr[f].push(i); if (!t || price > t.price) t = { n: p.n, f, price } } s.bought = null; s.sv++; buy(s); return t }
  const taken = new Set(s.fr.flat()), pool = [...s.sen.flat(), ...s.os].filter(p => !taken.has(p.id) && listed(p)).sort((a, b) => val(s, b) - val(s, a)); let top = null, order = IPL.map((_, i) => i)
  for (let n = 0; n < 30; n++) for (const f of order) { const M = men(s, f), os = M.filter(p => p.os).length; if (M.length >= 23) continue; const g = wantRole(M), i = pool.findIndex(p => GROUP[p.r] === g && (!p.os || os < 8)); if (i < 0) continue; const [p] = pool.splice(i, 1); s.fr[f].push(p.id); s.sv++; const v = Math.max(0, val(s, p) - 74), price = Math.round(clamp(3e6 * Math.exp(v * .24 + R(s) * .9), 3e6, 2.4e8) / 5e5) * 5e5; if (!top || price > top.price) top = { n: p.n, f, price } } return big ? top : null
}
/** An IPL contract in game coins. */
const pay = h => Math.round(6000 * Math.sqrt(h.price / 3e6) / 100) * 100
export const IPLs = { cut,
  top(s) { s.fr.forEach((l, f) => { s.sv++; const M = men(s, f); if (M.length < 17 && !s.bought) buy(s) }) },
  keep(s) {
    const h = s.h; release(s); if (h.fr == null) return null; const c = cut(s, h.fr, GROUP[h.r]), v = val(s, h) + (h.yr2 || 0), stay = v > c - 2 || h.kept < 1; h.kept = (h.kept || 0) + 1
    if (stay) { post(s, IPL[h.fr].n, 'You are staying', `You are on our list for the next season at the same money, ${T.money(h.price)}. That is ${pay(h).toLocaleString('en-IN')} coins.`); h.coins += pay(h); note(s, `${IPL[h.fr].n} kept you.`, 'pick'); return null }
    post(s, IPL[h.fr].n, 'Released', `We have let you go before the auction. You can put your name in again. The player we preferred in your place did more last season.`); note(s, `${IPL[h.fr].n} released you.`, 'miss'); h.fr = null; delete h.with.ipl; return 'post'
  },
  register(s) { const h = s.h; if (h.fr != null || !h.sen) return null; s.ask = ASK.register.make(s); return 'ask' },
  invite(s) { const h = s.h, g = GROUP[h.r], L = IPL.map((_, f) => ({ f, v: val(s, h) - cut(s, f, g) })).filter(x => x.v > -7).sort((a, b) => b.v - a.v).slice(0, 3); return L.map(x => x.f) },
  auction(s) {
    const h = s.h, top = () => buy(s, 1); if (!h.reg) { const t = top(); if (t && h.known >= 4) news(s, { p: 'The Morning Wicket', h: `${t.n} sold for ${T.money(t.price)}`, b: [`${IPL[t.f].n} paid the highest price of the day at the IPL auction in the middle of December.`] }); return null }
    const g = GROUP[h.r], B = IPL.map((_, f) => { const v = val(s, h) - cut(s, f, g) + (h.reg.f === f ? (h.reg.mark - 5) * 1.6 : 0); return { f, v, lim: h.reg.base * Math.exp(Math.max(0, v) * .16 * (.4 + R(s))) } }).filter(b => men(s, b.f).length < 23 && (s.looked?.f === b.f || b.v > 0 && R(s) < clamp(b.v / 6 + .3, 0, .95))).sort((a, b) => b.lim - a.lim), bids = []
    if (B.length) { let p = h.reg.base, i = B.length > 1 ? 1 : 0, x = B[i]; bids.push({ f: x.f, p }); while (B.length > 1 && bids.length < 14) { const o = B.find(b => b.f !== x.f && b.lim >= p * 1.05); if (!o) break; const st = p < 1e7 ? 5e5 : p < 2e7 ? 1e6 : 2e6; p += st * (bids.length > 6 ? 3 : 1); if (p > o.lim) break; x = o; bids.push({ f: x.f, p }) } }
    const a = s.auc = { base: h.reg.base, bids, sold: bids.length > 0, lot: 40 + Math.floor(R(s) * 160), ...(bids.length ? { f: bids.at(-1).f, price: bids.at(-1).p } : {}) }; if (a.sold) { h.fr = a.f; h.price = a.price; h.kept = 0; h.with.ipl = 'f' + a.f; h.coins += pay(h); a.coins = pay(h) } a.top = top(); h.reg = null
    if (a.sold) { first(s, 'sold', `Bought by ${IPL[a.f].n} for ${T.money(a.price)}`); post(s, IPL[a.f].n, 'Welcome', `You are ours for the season that starts on 27 March. Come to camp on 16 March. Your first contract pays ${pay(h).toLocaleString('en-IN')} coins.`) } else first(s, 'unsold:' + s.y, 'Unsold at the auction'); news(s, T.auctionNews(s, a)); return 'auction'
  },
}
export { trialOf }
