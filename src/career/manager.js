// The manager's club: the purse in and out, two transfer windows, and the whole season.
// The squad, the market and the XI already exist in economy.js; this adds the money around them
// and a calendar where every fixture is yours to play.
import { IPL } from './core.js'
import { squadOf, xiOf, market, board, xiStrength } from './economy.js'

export const PRIZE_WIN = 0.6          // crore a league win
export const PRIZE_CUP = 8            // crore for winning the cup
export const ACADEMY_COST = 1.2       // crore a level, a season
export const SCOUT_COST = 0.6         // crore a scout, a season
export const ROUNDS = 14
export const FINISH_PRIZE = { champions: 20, top4: 12, mid: 6, bottom: 0 }

const rnd = seed => { let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 } }
const R = (r, a, b) => a + Math.floor(r() * (b - a + 1))
const round2 = n => Math.round(n * 100) / 100
const others = club => IPL.filter(t => t !== club)

/** Everything a new manager's season needs, added to a save that predates it. */
export function mgrDefaults(c) {
  const m = c.m || {}
  return {
    budget: m.budget ?? 92, prize: m.prize ?? 0, sales: m.sales ?? 0,
    academy: m.academy ?? 2, scouts: m.scouts ?? 3, scouted: m.scouted || [],
    renewals: m.renewals || [], terminations: m.terminations || [],
    results: m.results || [], window: m.window || null, wants: m.wants || [],
    bench: m.bench || {}, lastFinish: m.lastFinish || null, gone: m.gone || [], windowsUsed: m.windowsUsed || [],
  }
}

/** The club's league opponents, one per round, plus the cup. */
export function fixtures(c) {
  const club = c.m.club, pool = others(club), r = rnd(`${c.id}-${c.season}-fixtures`), out = []
  for (let i = 0; i < ROUNDS; i++) out.push({ i, round: i + 1, opp: pool[(i + R(r, 0, 2)) % pool.length], cup: false })
  out.push({ i: ROUNDS, round: ROUNDS + 1, opp: pool[R(r, 0, pool.length - 1)], cup: true })
  return out.map(f => ({ ...f, result: (c.m.results || []).find(x => x.s === c.season && x.i === f.i) || null }))
}

/** Play one fixture: your real result if you played it, otherwise the XI decides it. */
export function recordFixture(c, i, won, how = 'played') {
  const f = fixtures(c).find(x => x.i === i)
  if (!f) return { error: 'No such fixture' }
  if (f.result) return { error: 'That one is already played' }
  const m = mgrDefaults(c)
  const prize = won ? (f.cup ? PRIZE_CUP : PRIZE_WIN) : 0
  const result = { s: c.season, i, round: f.round, opp: f.opp, won: !!won, cup: !!f.cup, how, prize }
  const next = { ...c, log: [...(c.log || []), { s: c.season, b: i, team: c.m.club, opp: f.opp, won: !!won, t: f.cup ? 'Cup' : 'League', h: {} }], w: (c.w || 0) + (won ? 1 : 0), l: (c.l || 0) + (won ? 0 : 1), m: { ...c.m, ...m, results: [...m.results, result], prize: round2(m.prize + prize) } }
  return { career: next, result, prize }
}

/** Quick result: the XI's rating against the opponent's, with a little noise. */
export function quickResult(c, i) {
  const f = fixtures(c).find(x => x.i === i)
  if (!f) return { error: 'No such fixture' }
  const r = rnd(`${c.id}-${c.season}-${i}-quick`), mine = xiStrength(xiOf(c)), theirs = 72 + f.round * 1.5
  const chance = Math.max(0.2, Math.min(0.8, 0.5 + (mine - theirs) / 100))
  return recordFixture(c, i, r() < chance, 'quick')
}

/** The league table: every club's season, your own results counted, the rest simulated. */
export function leagueTable(c) {
  const club = c.m.club, teams = IPL, r = rnd(`${c.id}-${c.season}-table`), rows = {}
  teams.forEach(t => { rows[t] = { t, p: 0, w: 0, l: 0, pts: 0, nrr: 0 } })
  const mine = c.m.results || []
  for (let round = 1; round <= ROUNDS; round++) {
    const played = mine.find(x => x.s === c.season && x.round === round && !x.cup)
    for (const t of teams) {
      if (t === club) {
        if (!played) continue
        rows[t].p++; played.won ? rows[t].w++ : rows[t].l++; rows[t].pts += played.won ? 2 : 0
        rows[t].nrr += played.won ? 0.12 : -0.12
        continue
      }
      // Every other club plays a round every week, whether or not you are watching.
      const opp = others(t)[R(r, 0, 8)]
      const won = r() < 0.5 + (rows[t].w - rows[opp].w) * 0.01
      rows[t].p++; won ? rows[t].w++ : rows[t].l++; rows[t].pts += won ? 2 : 0
      rows[t].nrr += won ? 0.1 : -0.1
    }
  }
  return Object.values(rows).sort((a, b) => b.pts - a.pts || b.nrr - a.nrr)
}

export const position = c => leagueTable(c).findIndex(r => r.t === c.m.club) + 1

/** The purse, both directions, with what each line is. */
export function purse(c) {
  const m = mgrDefaults(c), sq = squadOf(c), wages = round2(sq.reduce((s, p) => s + p.fee, 0))
  const signings = round2((c.m.signings || []).reduce((s, p) => s + p.fee, 0))
  const academy = round2(m.academy * ACADEMY_COST), scouts = round2(m.scouts * SCOUT_COST)
  const renewals = round2(m.renewals.reduce((s, x) => s + x.wage, 0)), termination = round2(m.terminations.reduce((s, x) => s + x.cost, 0))
  const total = round2(m.budget + m.prize + m.sales)
  const out = round2(wages + signings + academy + scouts + renewals + termination)
  return {
    budget: m.budget, prize: m.prize, sales: m.sales, total,
    wages, signings, academy, scouts, renewals, termination, out,
    room: round2(total - out), academyLevel: m.academy, scoutsOut: m.scouts,
  }
}

// ── the market, with scouts ──────────────────────────────────────────────
/** A lot is only a name once a scout has watched him. */
export function marketFor(c) {
  const m = mgrDefaults(c), lots = market(c)
  return lots.map(l => ({ ...l, known: m.scouted.includes(l.id), name: m.scouted.includes(l.id) ? l.name : 'Unscouted' }))
}

export function scoutLot(c, id) {
  const m = mgrDefaults(c)
  if (m.scouted.includes(id)) return { error: 'Already scouted' }
  if (m.scouts <= 0) return { error: 'No scouts left this season' }
  const next = { ...c, m: { ...c.m, ...m, scouts: m.scouts - 1, scouted: [...m.scouted, id] } }
  return { career: next, said: 'Your scout files a report: the name, the age, the numbers.' }
}

export function signLot(c, lot) {
  const p = purse(c)
  if (lot.fee > p.room) return { error: `That is ${lot.fee.toFixed(2)} crore and you have ${p.room.toFixed(2)}` }
  return { career: { ...c, m: { ...c.m, ...mgrDefaults(c), signings: [...(c.m.signings || []), { ...lot, known: true }] } } }
}

/** A loan costs no fee, only the wage, so it fits a squad that has no room left. */
export function loanLot(c, lot) {
  const m = mgrDefaults(c), sq = squadOf(c)
  const wage = round2(Math.max(0.2, lot.fee * 0.25))
  if (wage > purse(c).room) return { error: `The wage is ${wage.toFixed(2)} crore and you have ${purse(c).room.toFixed(2)} of room` }
  if (m.renewals.some(x => x.id === lot.id)) return { error: 'Already here on loan' }
  return { career: { ...c, m: { ...c.m, ...m, renewals: [...m.renewals, { id: lot.id, name: lot.name, wage, loan: true }] }, xi: (c.m.xi || []).length ? c.m.xi : sq.slice(0, 11).map(x => x.id) } }
}

/** A swap: one of yours out, theirs in, no money either way. */
export function swapLot(c, outId, lot) {
  const sq = squadOf(c), out = sq.find(p => p.id === outId)
  if (!out) return { error: 'Pick a player to send the other way' }
  if (!lot.known) return { error: 'Scout him before you swap anyone for him' }
  const m = mgrDefaults(c)
  return {
    career: {
      ...c,
      m: { ...c.m, ...m, signings: [...(c.m.signings || []), { ...lot, known: true, swapFor: out.name }], xi: (c.m.xi || []).filter(id => id !== outId) },
      log: [...(c.log || [])],
      swapped: [...(c.swapped || []), { out: out.name, in: lot.name, season: c.season }],
    },
    said: `${out.name} goes the other way. ${lot.name} arrives. No fee either way.`,
  }
}

// ── the two windows ─────────────────────────────────────────────────────
export function windowState(c) {
  const played = (c.m.results || []).filter(x => x.s === c.season && !x.cup).length
  const w = c.m.window && c.m.window.season === c.season ? c.m.window : null
  const mid = played >= 7 && !(c.m.windowsUsed || []).includes('mid')
  const end = played >= ROUNDS && !(c.m.windowsUsed || []).includes('end')
  const shut = w ? played - w.openedAt > 2 : false
  return { played, mid, end, window: shut ? null : w, shut, used: c.m.windowsUsed || [] }
}

/** Clubs come for your players. Up to two bids, each with a fee. */
export function openWindow(c, which) {
  const w = windowState(c)
  if (which === 'mid' && !w.mid) return { error: 'The mid-season window is not open' }
  if (which === 'end' && !w.end) return { error: 'The season-end window is not open' }
  const sq = [...squadOf(c), ...(c.m.signings || [])].filter(p => p.ovr >= 74)
  const r = rnd(`${c.id}-${c.season}-${which}-bids`)
  const picks = sq.sort((a, b) => b.ovr - a.ovr).slice(0, 2).concat(sq.slice(2).filter(() => r() < 0.3).slice(0, 1))
  const bids = picks.map((p, i) => ({ id: `sell-${p.id}`, playerId: p.id, name: p.name, ovr: p.ovr, fee: round2(Math.max(0.4, p.ovr * 0.05 + r() * 1.4)), from: others(c.m.club)[(i * 3 + R(r, 0, 8)) % 9], wage: p.fee }))
  const window = { season: c.season, which, openedAt: (c.m.results || []).filter(x => x.s === c.season).length, bids, sold: [], refused: [] }
  return { career: { ...c, m: { ...c.m, ...mgrDefaults(c), window, windowsUsed: [...(c.m.windowsUsed || []), which] } }, bids }
}

export function sellPlayer(c, bidId) {
  const w = c.m.window, bid = w?.bids.find(b => b.id === bidId)
  if (!bid) return { error: 'That bid has gone' }
  const m = mgrDefaults(c)
  return {
    career: {
      ...c,
      m: { ...c.m, ...m, sales: round2(m.sales + bid.fee), window: { ...w, sold: [...w.sold, bid.id] }, xi: (c.m.xi || []).filter(id => id !== bid.playerId), gone: [...(m.gone || []), { id: bid.playerId, name: bid.name, season: c.season, fee: bid.fee }] },
      log: c.log || [],
    },
    said: `${bid.name} joins ${bid.from}. ${bid.fee.toFixed(2)} crore goes into the purse.`,
  }
}

export function refuseBid(c, bidId) {
  const w = c.m.window, bid = w?.bids.find(b => b.id === bidId)
  if (!bid) return { error: 'That bid has gone' }
  return { career: { ...c, m: { ...c.m, ...mgrDefaults(c), window: { ...w, refused: [...w.refused, bidId] } } }, said: `You turn ${bid.from} down. ${bid.name} stays.` }
}

/** A benched signing loses form, then asks to leave. */
export function formWatch(c) {
  const xi = (c.m.xi || []).map(String), signed = (c.m.signings || [])
  const bench = { ...(mgrDefaults(c).bench || {}) }, wants = [...(mgrDefaults(c).wants || [])]
  signed.forEach(p => { if (!xi.includes(String(p.id))) bench[p.id] = (bench[p.id] || 0) + 1 })
  signed.forEach(p => { if ((bench[p.id] || 0) >= 3 && !wants.includes(p.id)) wants.push(p.id) })
  return { career: { ...c, m: { ...c.m, ...mgrDefaults(c), bench, wants } }, wants }
}

/** The academy: one of your own comes through each season, better with every level. */
export function academyIntake(c) {
  const m = mgrDefaults(c)
  if (m.academy <= 0) return { career: c, said: 'No academy: nobody comes through this year.' }
  const r = rnd(`${c.id}-${c.season}-academy`)
  const FIRST = ['Omkar', 'Tejas', 'Nikhil', 'Manav', 'Yash', 'Vivaan'], LAST = ['Rane', 'Menon', 'Kaul', 'Shah', 'Rathi', 'Nadkarni']
  const player = { id: `youth-${c.season}`, name: `${FIRST[R(r, 0, 5)]} ${LAST[R(r, 0, 5)]}`, role: ['opener', 'middle-order', 'all-rounder', 'spin-bowler', 'pace-bowler'][R(r, 0, 4)], overseas: false, ovr: 62 + m.academy * 3 + R(r, 0, 4), fee: round2(0.05 + m.academy * 0.02), form: 6, youth: true }
  return { career: { ...c, m: { ...c.m, ...m, signings: [...(c.m.signings || []), player] } }, said: `${player.name}, ${player.ovr}, comes through the academy.`, player }
}

/** End of season: what you won, where you finished, and next year's budget. */
export function endSeason(c) {
  const pos = position(c), table = leagueTable(c), cup = (c.m.results || []).some(x => x.s === c.season && x.cup && x.won)
  const band = pos === 1 ? 'champions' : pos <= 4 ? 'top4' : pos <= 7 ? 'mid' : 'bottom'
  const prize = round2(FINISH_PRIZE[band] + (cup ? PRIZE_CUP : 0))
  const budget = round2(92 + (pos === 1 ? 18 : pos <= 4 ? 10 : pos <= 7 ? 2 : -10))
  return {
    career: { ...c, season: c.season + 1, m: { ...c.m, ...mgrDefaults(c), budget, prize: 0, sales: 0, results: [], window: null, windowsUsed: [], scouted: [], bench: {}, wants: [], lastFinish: { season: c.season, pos, band, cup } }, done: false },
    prize, pos, band, cup, budget, table,
  }
}

export const boardOf = c => board(c)
