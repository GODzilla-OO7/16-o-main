// Player transfers, the seven-step chain: the window opens, clubs take interest, bids land,
// you negotiate, your club answers, you decide, and it follows you.
// A fee is paid by the club that signs you, never by you. Your money moves only for the agent
// and for buying your way out of a contract.
import { IPL } from './core.js'
import { SEASONS } from './script.js'

export const AGENT_CUT = 0.05      // the agent takes five per cent of every deal
export const BASE_PRICE = 0.50     // crore, an uncontracted player's auction starts here

const rnd = seed => { let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 } }
const R = (r, a, b) => a + Math.floor(r() * (b - a + 1))
const round2 = n => Math.round(n * 100) / 100
const ROLE_LINES = ['Opener, first choice', 'Opener, top of the order', 'Finisher, first choice', 'Middle order, all formats', 'Opener, all formats']

/** How many matches this season's script has. */
export const matchesThisSeason = c => (SEASONS[c.season]?.beats || []).filter(b => b.m).length || 3

/** The two windows: after two matches, and at season end. Each one once a season. */
export function windowOf(c) {
  const played = (c.log || []).filter(l => l.s === c.season).length
  const used = c.tr?.season === c.season ? (c.tr.windows || []) : []
  const mid = played >= 2 && !used.includes('mid')
  const end = played >= matchesThisSeason(c) && !used.includes('end')
  return { played, mid, end, open: c.tr?.season === c.season && c.tr?.step >= 2 && c.tr?.step <= 7 ? c.tr.window : null }
}

/** Contract seasons left, counted from the season it was signed. */
export const yearsLeft = c => Math.max(0, (c.contract?.years || 0) - (c.season - (c.contract?.signed || 0)))
export const uncontracted = c => yearsLeft(c) <= 0

/** What a move is worth to a club: form, fame, overall, age, and how much contract is left. */
function standing(c) {
  const log = (c.log || []).filter(l => l.s === c.season)
  const runs = log.reduce((s, l) => s + (l.h?.runs || 0), 0), wkts = log.reduce((s, l) => s + (l.h?.wkts || 0), 0)
  const form = log.length ? Math.min(1, (runs + wkts * 12) / (log.length * 45)) : 0
  return { overall: 78 + c.season * 2 + Math.round((c.fame || 0) / 12), form, fame: (c.fame || 0) / 100, age: (c.p?.age || 20) + c.season, left: yearsLeft(c) }
}

/** Step 2: who is watching, and why. Nothing here is an offer yet. */
export function interest(c) {
  const s = standing(c)
  const r = rnd(`${c.id}-${c.season}-${c.tr?.window || 'mid'}-interest`)
  const clubs = IPL.filter(t => t !== c.p?.team)
  const n = Math.max(1, Math.min(4, Math.round(1 + s.form * 2 + s.fame * 2 - (s.age > 30 ? 1 : 0))))
  const scored = clubs.map(t => ({ t, k: r() })).sort((a, b) => a.k - b.k).slice(0, n).map(x => x.t)
  return scored.map(club => ({ club, why: s.form > .55 ? 'Your form this season' : s.fame > .4 ? 'Your name sells shirts' : 'Your age and your price', heat: s.form + s.fame > 1 ? 'Hot' : s.form + s.fame > .6 ? 'Warm' : 'Watching' }))
}

/** Step 3: the bids. Up to four clubs, each with a fee, a wage, years and a promised role. */
export function bidsFor(c) {
  const s = standing(c), r = rnd(`${c.id}-${c.season}-${c.tr?.window || 'mid'}-bids`)
  const watching = interest(c).slice(0, R(r, 2, 4))
  return watching.map((w, i) => {
    const fee = round2(Math.max(BASE_PRICE, (0.35 + s.fame * 2.6 + s.form * 1.3 + c.season * 0.22 + r() * 0.5) * (1 - i * 0.06)))
    const wage = round2(Math.max(0.30, Math.min(fee * 0.34, fee * 0.22 + r() * 0.14)))
    return { id: `${w.club.replace(/\s+/g, '')}-${i}`, club: w.club, why: w.why, heat: w.heat, fee, wage, years: R(r, 2, 4), role: ROLE_LINES[R(r, 0, ROLE_LINES.length - 1)], patience: 2 + (w.heat === 'Hot' ? 1 : 0), state: 'live' }
  })
}

export function openWindow(c, which) {
  const w = windowOf(c)
  if (which === 'mid' && !w.mid) return { error: 'The mid-season window is shut' }
  if (which === 'end' && !w.end) return { error: 'The season-end window is not open yet' }
  const used = c.tr?.season === c.season ? (c.tr.windows || []) : []
  const tr = { season: c.season, window: which, step: 2, windows: [...used, which], bids: [], chosen: null, answer: null, rounds: 0, log: [] }
  const next = { ...c, tr }
  return { career: { ...next, tr: { ...tr, bids: bidsFor(next) } } }
}

const live = (c, id) => (c.tr?.bids || []).find(b => b.id === id && b.state === 'live')

/** Step 4: ask for money, years or the role. Every round can sour a club, and one can walk. */
export function ask(c, id, kind) {
  const b = live(c, id)
  if (!b) return { error: 'That bid has gone' }
  if (b.patience <= 0) return { error: `${b.club} have stopped taking calls` }
  const r = rnd(`${c.id}-${b.id}-${c.tr.rounds}-${kind}`)
  const sour = r() < 0.18 + (b.heat === 'Hot' ? 0 : 0.12)
  const walked = b.patience <= 1 && sour
  const up = 1 + (kind === 'money' ? 0.12 + r() * 0.08 : kind === 'years' ? 0 : 0.06 + r() * 0.06)
  const bid = {
    ...b,
    fee: kind === 'money' ? round2(b.fee * up) : b.fee,
    wage: kind === 'money' ? round2(b.wage * (1 + (up - 1) * 0.6)) : b.wage,
    years: kind === 'years' ? Math.min(5, b.years + 1) : b.years,
    role: kind === 'role' ? ROLE_LINES[Math.min(ROLE_LINES.length - 1, ROLE_LINES.indexOf(b.role) + 1)] : b.role,
    patience: b.patience - 1,
    state: walked ? 'walked' : 'live',
  }
  const bids = c.tr.bids.map(x => x.id === id ? bid : x)
  const said = walked ? `${b.club} walk away from the table.` : sour ? `${b.club} do not like it. One more ask and they may go.` : `${b.club} come back with more.`
  return { career: { ...c, tr: { ...c.tr, bids, rounds: (c.tr.rounds || 0) + 1, log: [...(c.tr.log || []), said] } }, said, walked }
}

/** Step 5: your club. They take the fee, or use retention to match it and keep you. */
export function toClub(c, id) {
  const b = live(c, id)
  if (!b) return { error: 'That bid has gone' }
  const r = rnd(`${c.id}-${c.season}-${c.tr.window}-${b.id}-club`)
  const wants = (c.heart || 0) >= 45 || (c.honour || 0) >= 55
  const matched = wants && r() < 0.6
  const wage = round2(Math.max(b.wage, (c.contract?.fee || 0.4) * 1.2))
  const answer = matched ? { kind: 'retained', wage, years: Math.max(2, Math.min(4, b.years)), club: c.p.team } : { kind: 'accepted', fee: b.fee }
  const said = matched ? `${c.p.team} invoke retention: they will match the terms and keep you.` : `${c.p.team} accept the fee. The move is yours to take.`
  return { career: { ...c, tr: { ...c.tr, chosen: b.id, answer, step: 6, log: [...(c.tr.log || []), said] } }, answer, said }
}

/** Step 6 and 7: stay and extend, or move. Moving pays the signing bonus and the agent his five per cent. */
export function decide(c, choice) {
  const b = live(c, c.tr?.chosen) || (c.tr?.bids || []).find(x => x.id === c.tr?.chosen)
  if (!b) return { error: 'That bid has gone' }
  const agent = round2((choice === 'move' ? b.fee : (c.tr.answer?.wage || b.wage)) * AGENT_CUT)
  if (choice === 'stay') {
    const wage = round2(Math.max(c.tr.answer?.wage || 0, (c.contract?.fee || 0.4) * 1.1))
    const years = Math.max(2, c.tr.answer?.years || b.years)
    const next = { ...c, contract: { fee: wage, years, signed: c.season, club: c.p.team }, heart: Math.min(100, (c.heart || 0) + 5), honour: Math.min(100, (c.honour || 0) + 3), ledger: [...(c.ledger || []), { id: 'agent', amount: agent, season: c.season, what: 'Agent, five per cent of the new deal' }], tr: { ...c.tr, step: 7, done: true, result: `You stay. ${c.p.team} pay you ${wage} crore a season for ${years}.` } }
    return { career: next, said: next.tr.result }
  }
  const bonus = round2(b.fee * 0.10)
  const fame = Math.min(100, (c.fame || 0) + (b.fee >= 3 ? 8 : 4)), heart = Math.max(0, (c.heart || 0) - (b.fee >= 3 ? 6 : 3))
  const next = {
    ...c, p: { ...c.p, team: b.club }, contract: { fee: b.wage, years: b.years, signed: c.season, club: b.club },
    fame, heart, target: { club: b.club, aim: 'top four', season: c.season },
    ledger: [...(c.ledger || []), { id: 'signing', amount: -bonus, season: c.season, what: `Signing bonus, ${b.club}` }, { id: 'agent', amount: agent, season: c.season, what: 'Agent, five per cent of the move' }],
    tr: { ...c.tr, step: 7, done: true, result: `You move to ${b.club} for ${b.fee} crore. ${b.club} want the top four in your first season.` },
  }
  return { career: next, said: next.tr.result }
}

/** Buying your way out: what is left on the deal, paid by you. */
export function buyoutCost(c) {
  const left = yearsLeft(c)
  return round2(Math.max(0.1, (c.contract?.fee || 0.4) * left * 0.8))
}

export function release(c, balance = 0) {
  const cost = buyoutCost(c)
  if (cost > balance) return { error: `The buy-out is ${cost.toFixed(2)} crore and your wallet has less` }
  return {
    career: {
      ...c, contract: { fee: 0, years: 0, signed: c.season, club: c.p.team },
      ledger: [...(c.ledger || []), { id: 'release', amount: cost, season: c.season, what: 'Bought out of the contract' }],
      tr: { season: c.season, window: 'auction', step: 3, windows: [...(c.tr?.season === c.season ? c.tr.windows || [] : []), 'auction'], bids: auction(c), chosen: null, answer: null, rounds: 0, log: ['You bought your way out. Nobody holds your contract now.'] },
    },
    cost,
  }
}

/** Uncontracted: an auction at base price. Every club starts at the base. */
export function auction(c) {
  const r = rnd(`${c.id}-${c.season}-auction`), clubs = IPL.filter(t => t !== c.p?.team)
  return [0, 1, 2].map(i => {
    const club = clubs[(R(r, 0, clubs.length - 1) + i * 3) % clubs.length]
    const fee = round2(BASE_PRICE * (1 + i * 0.25))
    return { id: `auction-${club.replace(/\s+/g, '')}-${i}`, club, why: 'Auction, base price', heat: i === 0 ? 'Hot' : 'Warm', fee, wage: round2(0.30 + i * 0.05), years: R(r, 1, 3), role: ROLE_LINES[i % ROLE_LINES.length], patience: 2, state: 'live', base: true }
  })
}

/** The whole chain, as the desk draws it. */
export const STEPS = [
  ['Window opens', 'Mid-season, then the long one at season end. Nothing moves outside a window.'],
  ['Clubs take interest', 'Form, fame, overall, age, and how long is left on your deal.'],
  ['Bids land', 'Up to four clubs, each with a fee, a wage, years, and the role they promise.'],
  ['You negotiate', 'Ask for money, years or the role. Each round can sour a club, and one can walk.'],
  ['Your club answers', 'They accept the fee, or use retention to match it and keep you.'],
  ['You decide', 'Stay and extend, or move. Moving pays the signing bonus and the agent his five per cent.'],
  ['It follows you', 'A big move lifts fame and lowers heart. The new club wants the top four in your first season.'],
]
