// Career money, contracts, offers, the purse, the board and the squad.
// Everything here is derived from the career save that already exists, so a
// career_v1 save keeps its log and gains a wallet without losing a season.
import { IPL, table } from './core.js'

export const L = n => `₹${(n / 100).toFixed(n % 100 === 0 ? 0 : 2)} cr`
export const cr = n => `${n < 1 ? `${Math.round(n * 100)} L` : `${n.toFixed(2)} cr`}`
export const MATCH_FEE = 0.06 // crore a game
export const GOAL_BONUS = 0.25 // crore, paid the moment an objective is met
export const WIN_BONUS = 0.04 // crore a win
export const PURSE = 92 // crore for a manager

// Deterministic noise: the same save always gets the same market and offers.
const rnd = seed => { let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 } }
const R = (r, a, b) => a + Math.floor(r() * (b - a + 1))
const pickOne = (r, list) => list[Math.floor(r() * list.length)]

// ── the things money buys ────────────────────────────────────────────────
export const SPEND = [
  { id: 'camp', n: 'Batting camp, six weeks', d: 'Off-season work with your own coach', cost: 0.18, fx: { bat: 2, fit: 1 }, tag: 'Game' },
  { id: 'flat', n: 'Family apartment, Bandra', d: 'Moves your family out of the rented flat', cost: 1.20, fx: { heart: 6, fame: 2 }, tag: 'Life' },
  { id: 'academy', n: 'Academy in Madurai', d: 'Pays for forty kids, every year', cost: 0.60, fx: { honour: 8, fame: 3 }, tag: 'Name' },
  { id: 'agent', n: 'New agent', d: 'A bigger agency, better offers', cost: 0.25, fx: { fame: 1 }, tag: 'Market', once: true },
  { id: 'charity', n: 'Charity match in your town', d: 'One Sunday, three thousand people', cost: 0.12, fx: { honour: 4, heart: 2 }, tag: 'Name' },
  { id: 'stake', n: 'A stake in a franchise', d: 'Owners only let players in once they are finished', cost: 0, locked: 8, fx: {}, tag: 'Later' },
]

// ── the save: what a career gains the first time it is opened ────────────
export function migrate(c) {
  if (!c) return c
  if (!c.role) c.role = 'player'
  c.contract ||= { fee: c.role === 'manager' ? 0 : 0.4, years: 3, signed: 0, club: c.p?.team }
  c.ledger ||= []
  c.spends ||= []
  c.offers ||= []
  c.mgr ||= c.role === 'manager' ? managerState(c) : null
  return c
}

export function managerState(c) {
  return {
    name: c.m?.name || 'The manager', club: c.m?.club || IPL[7], age: c.m?.age || 38,
    philosophy: c.m?.philosophy || ['attack', 'youth', 'data'],
    xi: c.m?.xi || [], tactics: c.m?.tactics || { approach: 60, newBall: 45, field: 55 },
    purse: c.m?.purse ?? PURSE, signings: c.m?.signings || [], round: c.m?.round || 0,
  }
}

// ── fees, wallet, contract ───────────────────────────────────────────────
/** What the season log says you did. Money is added on top of this, never inside it. */
export function form(c) {
  const log = c.log || []
  return { games: log.length, wins: log.filter(l => l.won).length, runs: log.reduce((s, l) => s + (l.h?.runs || 0), 0), wkts: log.reduce((s, l) => s + (l.h?.wkts || 0), 0) }
}

export function fees(c) {
  const f = form(c)
  const seasonFee = c.contract?.fee || 0
  const matchFees = f.games * MATCH_FEE
  const bonuses = f.wins * WIN_BONUS
  const endorsement = (c.fame || 0) >= 45 ? 0.20 : (c.fame || 0) >= 25 ? 0.08 : 0
  const met = c.p ? objectives(c, table).filter(g => g.pct >= 100) : []
  const goalBonus = Math.round(met.length * GOAL_BONUS * 100) / 100
  return { ...f, seasonFee, matchFees, bonuses, endorsement, goalBonus, goalsMet: met.length, earned: seasonFee + matchFees + bonuses + endorsement + goalBonus }
}

export function wallet(c) {
  const f = fees(c), L = c.ledger || []
  const income = Math.round(-L.filter(x => x.amount < 0).reduce((s, x) => s + x.amount, 0) * 100) / 100
  const spent = Math.round(L.filter(x => x.amount > 0).reduce((s, x) => s + x.amount, 0) * 100) / 100
  return { ...f, income, spent, balance: Math.max(0, Math.round((f.earned + income - spent) * 100) / 100) }
}

export function spendOn(c, id) {
  const item = SPEND.find(x => x.id === id)
  if (!item || item.locked) return { error: 'Not yet' }
  if ((c.spends || []).includes(id) && item.once) return { error: 'Already done' }
  const w = wallet(c)
  if (item.cost > w.balance + 1e-9) return { error: 'Not enough in the wallet' }
  const next = { ...c, ledger: [...(c.ledger || []), { id, amount: item.cost, season: c.season, what: item.n }], spends: [...(c.spends || []), id] }
  next.heart = clamp(next.heart + (item.fx.heart || 0)); next.fame = clamp(next.fame + (item.fx.fame || 0)); next.honour = clamp(next.honour + (item.fx.honour || 0))
  return { career: next, item }
}
const clamp = v => Math.max(0, Math.min(100, v))

// ── offers on the player ─────────────────────────────────────────────────
export function offersFor(c) {
  if (!c.p) return []
  const r = rnd(`${c.id}-${c.season}-offers`), overall = 78 + c.season * 2 + Math.round((c.fame || 0) / 12)
  const clubs = IPL.filter(t => t !== c.p.team)
  return [0, 1, 2].map(i => {
    const club = clubs[(Math.floor(r() * clubs.length) + i * 3) % clubs.length]
    const fee = Math.round((overall * 0.10 + r() * 3) * 100) / 100
    return { id: `${club}-${i}`, club, fee, years: R(r, 2, 4), role: ['Opener, first choice', 'Opener, top of the order', 'Opener, all formats'][i], interest: ['Hot', 'Warm', 'Watching'][i] }
  })
}

export function takeOffer(c, id) {
  const o = offersFor(c).find(x => x.id === id)
  if (!o) return { error: 'That offer has gone' }
  const bonus = Math.round(o.fee * 10) / 100
  const next = { ...c, p: { ...c.p, team: o.club }, contract: { fee: o.fee, years: o.years, signed: c.season, club: o.club }, ledger: [...(c.ledger || []), { id: 'signing', amount: -bonus, season: c.season, what: `Signing bonus, ${o.club}` }], offers: [] }
  return { career: next, offer: o }
}

// ── objectives, from the log and the table ───────────────────────────────
export function objectives(c, tableFn) {
  const f = form(c), T = tableFn ? tableFn(c) : null, pos = T ? T.rows.findIndex(r => r.t === T.you) + 1 : 0
  const avg = f.games ? f.runs / Math.max(1, f.games - 1) : 0
  return [
    { id: 'avg', who: 'Your agent', n: `Average ${30 + c.season} this season`, now: `${avg.toFixed(1)} now`, pct: Math.min(100, Math.round(avg / (30 + c.season) * 100)) },
    { id: 'top4', who: 'The club', n: 'Finish in the top four', now: pos ? `${pos}${['st', 'nd', 'rd'][pos - 1] || 'th'} now` : 'not started', pct: pos ? Math.max(8, 100 - (pos - 1) * 22) : 0 },
    { id: 'runs', who: 'You', n: 'Break your own best season', now: `${f.runs} runs`, pct: Math.min(100, Math.round(f.runs / (420 + c.season * 20) * 100)) },
  ]
}

// ── the manager's side: purse, squad, market, board ──────────────────────
const FIRST = ['Arjun', 'Rahul', 'Kabir', 'Ishan', 'Dev', 'Sameer', 'Vivaan', 'Aditya', 'Nikhil', 'Rohan', 'Yash', 'Manav', 'Kabir', 'Aryan', 'Tejas', 'Omkar']
const LAST = ['Deshpande', 'Verma', 'Sen', 'Nair', 'Brar', 'Chaudhary', 'Menon', 'Rane', 'Kaul', 'Shah', 'Rathi', 'Nadkarni', 'Fernandes', 'Aziz', 'Chatterjee', 'Ahmed']
const ROLES = ['opener', 'opener', 'top-order', 'middle-order', 'middle-order', 'wicket-keeper', 'all-rounder', 'all-rounder', 'spin-bowler', 'spin-bowler', 'pace-bowler', 'pace-bowler']
const OVERSEAS = ['Tom Ashworth', 'Mitchell Frayne', 'Rashid Kamal', 'Dan Coetzee', 'Liam Booth']

export function squadOf(c) {
  const club = c.m?.club || IPL[7], r = rnd(`${club}-squad`), out = [], gone = (c.m?.gone || []).map(x => x.id)
  for (let i = 0; i < 16; i++) {
    const overseas = i >= 12
    out.push({
      id: `${club.slice(0, 3)}-${i}`,
      name: overseas ? OVERSEAS[i - 12] : `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`,
      role: ROLES[i % ROLES.length], overseas,
      ovr: R(r, 68, 88), fee: Math.round((R(r, 40, 1600) / 100) * 100) / 100,
      form: R(r, 4, 9),
    })
  }
  const sorted = out.sort((a, b) => b.ovr - a.ovr)
  const sum = sorted.reduce((n, p) => n + p.fee, 0) || 1
  sorted.forEach(p => { p.fee = Math.round(p.fee / sum * 73.6 * 100) / 100 })
  return sorted.filter(p => !gone.includes(p.id))
}

export function xiOf(c) {
  const sq = squadOf(c), sel = (c.m?.xi || []).filter(id => sq.some(p => p.id === id))
  if (sel.length === 11) return sq.filter(p => sel.includes(p.id))
  return sq.slice(0, 11)
}

export function setXI(c, ids) { return { ...c, m: { ...c.m, xi: ids.slice(0, 11) } } }

export function purseOf(c) {
  const sq = squadOf(c), signings = (c.m?.signings || [])
  const wages = Math.round(sq.reduce((s, p) => s + p.fee, 0) * 100) / 100
  const spent = Math.round(signings.reduce((s, p) => s + p.fee, 0) * 100) / 100
  const committed = Math.round((wages + spent) * 100) / 100
  return { total: 92, wages, committed, room: Math.max(0, Math.round((92 - committed) * 100) / 100), spent, slots: 25 - sq.length - signings.length }
}

export function market(c) {
  const r = rnd(`${c.id}-${c.season}-market`), out = []
  for (let i = 0; i < 8; i++) out.push({
    id: `lot-${c.season}-${i}`,
    name: i % 4 === 3 ? OVERSEAS[i % OVERSEAS.length] : `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`,
    role: pickOne(r, ['opener', 'middle-order', 'all-rounder', 'spin-bowler', 'pace-bowler', 'wicket-keeper']),
    age: R(r, 20, 31), ovr: R(r, 74, 89), fee: Math.round(R(r, 60, 900) / 100 * 100) / 100, club: pickOne(r, IPL),
  })
  return out
}

export function bid(c, lot) {
  const p = purseOf(c)
  if (lot.fee > p.room) return { error: `That is ${cr(lot.fee)} and you have ${cr(p.room)}` }
  return { career: { ...c, m: { ...c.m, signings: [...(c.m.signings || []), lot] } } }
}

export function board(c) {
  const log = c.log || [], wins = log.filter(l => l.won).length, losses = log.filter(l => l.won === false).length
  const conf = Math.max(5, Math.min(95, 50 + wins * 5 - losses * 4))
  return { conf, wins, losses, verdict: conf >= 70 ? 'Secure' : conf >= 50 ? 'Steady' : conf >= 35 ? 'Under pressure' : 'Precarious' }
}

export function simRound(c, opp, won) {
  const entry = { s: c.season, b: c.m?.round || 0, team: c.m?.club, opp, won, t: 'League', h: {} }
  return { ...c, log: [...(c.log || []), entry], w: (c.w || 0) + (won ? 1 : 0), l: (c.l || 0) + (won ? 0 : 1), m: { ...c.m, round: (c.m?.round || 0) + 1 } }
}

export function xiStrength(xi) { return xi.length ? Math.round(xi.reduce((s, p) => s + p.ovr, 0) / xi.length) : 70 }
export function winChance(xi, oppOvr) { return Math.max(0.2, Math.min(0.8, 0.5 + (xiStrength(xi) - oppOvr) / 100)) }
